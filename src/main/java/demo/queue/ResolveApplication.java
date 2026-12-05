package demo.queue;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Info;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@OpenAPIDefinition(info = @Info(title = "Resolve Help Desk API", version = "1.0"))
public class ResolveApplication {
    public static void main(String[] args) {
        SpringApplication.run(ResolveApplication.class, args);
    }
}
