package demo.queue;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {
    public enum Status { OPEN, IN_PROGRESS, RESOLVED }
    public enum Priority { LOW, MEDIUM, HIGH }

    public record CreateTicket(
            @NotBlank @Size(max = 100) String requester,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 140) String subject,
            @NotBlank @Size(max = 4000) String description,
            @NotNull Priority priority) {}

    public record ChangeStatus(@NotNull Status status) {}
    public record AddComment(@NotBlank @Size(max = 100) String author,
                             @NotBlank @Size(max = 2000) String body) {}
    public record Ticket(long id, String requester, String email, String subject,
                         String description, Priority priority, Status status, OffsetDateTime createdAt) {}
    public record Comment(long id, String author, String body, OffsetDateTime createdAt) {}
    public record Detail(Ticket ticket, List<Comment> comments) {}
    public record TicketPage(List<Ticket> items, long total, int page, int size) {}
    public record Counts(long total, long open, long inProgress, long resolved) {}

    private static final RowMapper<Ticket> TICKET = (row, index) -> new Ticket(
            row.getLong("id"), row.getString("requester"), row.getString("email"),
            row.getString("subject"), row.getString("description"),
            Priority.valueOf(row.getString("priority")), Status.valueOf(row.getString("status")),
            row.getObject("created_at", OffsetDateTime.class));

    private final JdbcClient db;

    public TicketController(JdbcClient db) {
        this.db = db;
    }

    @GetMapping
    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public TicketPage list(@RequestParam(defaultValue = "") String q,
                           @RequestParam(required = false) Status status,
                           @RequestParam(required = false) Priority priority,
                           @RequestParam(defaultValue = "0") int page,
                           @RequestParam(defaultValue = "6") int size) {
        if (page < 0 || size < 1 || size > 50 || q.length() > 140) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the page, size, and search length.");
        }
        String where = """
                FROM tickets
                WHERE strpos(lower(subject), lower(:query)) > 0
                  AND (:status = '' OR status = :status)
                  AND (:priority = '' OR priority = :priority)
                """;
        Map<String, String> filters = Map.of("query", q.strip(),
                "status", status == null ? "" : status.name(),
                "priority", priority == null ? "" : priority.name());
        long total = db.sql("SELECT count(*) " + where).params(filters).query(Long.class).single();
        var items = db.sql("SELECT * " + where + " ORDER BY created_at DESC, id DESC LIMIT :size OFFSET :offset")
                .params(filters).param("size", size).param("offset", (long) page * size)
                .query(TICKET).list();
        return new TicketPage(items, total, page, size);
    }

    @GetMapping("/counts")
    public Counts counts() {
        return db.sql("""
                SELECT count(*), count(*) FILTER (WHERE status = 'OPEN'),
                       count(*) FILTER (WHERE status = 'IN_PROGRESS'),
                       count(*) FILTER (WHERE status = 'RESOLVED')
                FROM tickets
                """).query((row, index) -> new Counts(row.getLong(1), row.getLong(2),
                        row.getLong(3), row.getLong(4))).single();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Ticket create(@Valid @RequestBody CreateTicket input) {
        return db.sql("""
                INSERT INTO tickets (requester, email, subject, description, priority, status)
                VALUES (:requester, :email, :subject, :description, :priority, 'OPEN')
                RETURNING *
                """).param("requester", input.requester().strip()).param("email", input.email().strip())
                .param("subject", input.subject().strip()).param("description", input.description().strip())
                .param("priority", input.priority().name()).query(TICKET).single();
    }

    @GetMapping("/{id}")
    public Detail detail(@PathVariable long id) {
        Ticket ticket = db.sql("SELECT * FROM tickets WHERE id = :id").param("id", id)
                .query(TICKET).optional().orElseThrow(TicketController::missing);
        var comments = db.sql("SELECT * FROM comments WHERE ticket_id = :id ORDER BY created_at, id")
                .param("id", id).query((row, index) -> new Comment(row.getLong("id"),
                        row.getString("author"), row.getString("body"),
                        row.getObject("created_at", OffsetDateTime.class))).list();
        return new Detail(ticket, comments);
    }

    @PatchMapping("/{id}/status")
    public Ticket status(@PathVariable long id, @Valid @RequestBody ChangeStatus input) {
        return db.sql("UPDATE tickets SET status = :status WHERE id = :id RETURNING *")
                .param("status", input.status().name()).param("id", id)
                .query(TICKET).optional().orElseThrow(TicketController::missing);
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public Comment comment(@PathVariable long id, @Valid @RequestBody AddComment input) {
        return db.sql("""
                INSERT INTO comments (ticket_id, author, body)
                SELECT id, :author, :body FROM tickets WHERE id = :id
                RETURNING *
                """).param("id", id).param("author", input.author().strip())
                .param("body", input.body().strip())
                .query((row, index) -> new Comment(row.getLong("id"), row.getString("author"),
                        row.getString("body"), row.getObject("created_at", OffsetDateTime.class)))
                .optional().orElseThrow(TicketController::missing);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail invalid(MethodArgumentNotValidException error) {
        var first = error.getBindingResult().getFieldErrors().get(0);
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                first.getField() + " " + first.getDefaultMessage());
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found.");
    }
}
