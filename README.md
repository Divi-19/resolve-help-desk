# Resolve Help Desk

Resolve is a Java and React portfolio project for handling customer support tickets. A customer can submit a request, and a support agent can search the queue, reply, and change the ticket's status. PostgreSQL stores tickets and replies across application restarts.

![Resolve Help Desk ticket dashboard](docs/dashboard.png)

## Run locally

Install Java 17 or later, Maven, Node.js 22.12 or later, and Docker with Compose. From the project folder, run these PowerShell commands:

```powershell
docker compose up -d --wait db
$env:DB_URL = 'jdbc:postgresql://127.0.0.1:5433/resolve'
$env:DB_PASSWORD = 'resolve_local'
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
mvn package
java -jar target/resolve-help-desk-1.0.0.jar
```

Open [the dashboard](http://127.0.0.1:8080) or [Swagger UI](http://127.0.0.1:8080/docs). If you already have PostgreSQL, create a dedicated `resolve` database and set `DB_URL`, `DB_USER`, and `DB_PASSWORD` for it. The Compose credentials are for the local demo. Spring creates the tables and adds six sample tickets at startup.

For frontend development, run Spring on port 8080 and use `npm.cmd --prefix frontend run dev` in a second terminal. On macOS or Linux, use `npm` and `export NAME=value` for environment variables. Run `docker compose stop db` to stop the Compose database and keep its data.

## Walkthrough

1. Open **Tickets** and select **High** in the priority filter to find urgent requests.
2. Click **New ticket** and submit “Receipt download fails” with a fictional name and email.
3. Change **Status** to **In progress**, add a reply, and then resolve the ticket.
4. Return to the queue and filter by **Resolved**. Refresh the browser to show that the update persisted.

## Implementation

- React provides a responsive ticket queue, creation form, and ticket detail view.
- Spring Boot validates requests and exposes a REST API with OpenAPI documentation.
- Spring JDBC uses parameterized queries, database constraints, and stable queue pagination.
- The app is a local portfolio demo with a shared workspace. It binds to loopback by default. Public deployment requires authentication and role-based access controls.

## API

| Method and route | Purpose |
| --- | --- |
| `GET /api/tickets` | Search by subject and filter by status or priority. Supports zero-based `page` and `size`. |
| `GET /api/tickets/counts` | Get totals for the dashboard cards. |
| `POST /api/tickets` | Create a new open ticket. |
| `GET /api/tickets/{id}` | Read a ticket and its comments. |
| `PATCH /api/tickets/{id}/status` | Change ticket status. |
| `POST /api/tickets/{id}/comments` | Add a reply. |

From a second PowerShell terminal, run `./scripts/smoke-test.ps1` to check the API. The script creates one sample ticket with a reply in the database.
