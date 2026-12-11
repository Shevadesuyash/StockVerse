FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY services/inventory/pom.xml ./pom.xml
COPY services/inventory/src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre-alpine
RUN apk add --no-cache curl
WORKDIR /app
COPY --from=build /workspace/target/inventory-0.1.0-SNAPSHOT.jar /app/inventory.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/inventory.jar"]
