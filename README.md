# Week 8 — API Landscape: API Gateway + AppSync

This project demonstrates both REST and GraphQL API development on AWS, covering API Gateway with OpenAPI specs, direct service integrations, mapping templates, and AppSync with multiple data sources and subscriptions.

## Project Structure

```
week8/
├── rest-api/          # API Gateway REST API
│   ├── template.yaml  # SAM template
│   ├── openapi.yaml   # OpenAPI 3.0 spec with APIGW extensions
│   └── functions/     # Lambda handler for POST/GET /tasks
├── graphql-api/       # AppSync GraphQL API
│   ├── template.yaml  # SAM template
│   ├── schema.graphql # GraphQL schema
│   └── functions/     # Lambda resolver for mutations
├── event-api/         # Bonus: AppSync Event API
│   ├── template.yaml
│   └── test-publish.sh
└── README.md
```

## Part 1: REST API (API Gateway)

### Features Implemented

| Feature | Route | Details |
|---------|-------|---------|
| OpenAPI Schema | All routes | API defined via `openapi.yaml` with API Gateway extensions |
| Lambda Integration | `POST /tasks`, `GET /tasks` | Standard Lambda proxy integration |
| Direct DynamoDB Integration | `GET /tasks/{taskId}` | No Lambda — API Gateway talks directly to DynamoDB |
| Direct DynamoDB Integration | `DELETE /tasks/{taskId}` | No Lambda — direct delete |
| Direct EventBridge Integration | `POST /events` | API Gateway sends events directly to EventBridge |
| Direct SQS Integration | `POST /messages` | API Gateway sends messages directly to SQS |
| Mapping Templates | Direct integrations | VTL templates transform requests/responses |

### Deploy

```bash
cd rest-api
sam build
sam deploy --guided
```

### Test

```bash
API_URL="<YOUR_REST_API_ENDPOINT>"

# Create task (Lambda integration)
curl -s -X POST $API_URL/tasks \
  -H "Content-Type: application/json" \
  -d '{"title": "Learn API Gateway", "description": "OpenAPI and direct integrations"}' | python3 -m json.tool

# List tasks (Lambda integration)
curl -s $API_URL/tasks | python3 -m json.tool

# Get task by ID (Direct DynamoDB integration - no Lambda!)
curl -s $API_URL/tasks/<TASK_ID> | python3 -m json.tool

# Delete task (Direct DynamoDB integration)
curl -s -X DELETE $API_URL/tasks/<TASK_ID> | python3 -m json.tool

# Send event to EventBridge (Direct integration)
curl -s -X POST $API_URL/events \
  -H "Content-Type: application/json" \
  -d '{"eventType": "TaskCreated", "detail": {"taskId": "123", "title": "Test"}}' | python3 -m json.tool

# Send message to SQS (Direct integration)
curl -s -X POST $API_URL/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "Process this task"}' | python3 -m json.tool
```

### OpenAPI Schema

The API is defined using OpenAPI 3.0 with API Gateway extensions (`x-amazon-apigateway-integration`). This approach:
- Provides a single source of truth for the API contract
- Can be exported and shared with tools like SwaggerHub or ReadMe for developer portals
- Enables API-first development — define the contract, then implement

### Direct Service Integrations vs Lambda

| Route | Integration Type | Why |
|-------|-----------------|-----|
| `POST /tasks` | Lambda | Complex business logic (UUID generation, validation) |
| `GET /tasks` | Lambda | Scan with potential filtering logic |
| `GET /tasks/{taskId}` | Direct DynamoDB | Simple key lookup — no logic needed, saves Lambda cost and latency |
| `DELETE /tasks/{taskId}` | Direct DynamoDB | Simple key delete — no logic needed |
| `POST /events` | Direct EventBridge | Fire-and-forget event publishing — no processing needed |
| `POST /messages` | Direct SQS | Queue a message — no processing needed |

Direct integrations eliminate Lambda from the request path, which means:
- Lower latency (no cold starts, no Lambda overhead)
- Lower cost (no Lambda invocation charges)
- Higher reliability (fewer moving parts)
- Trade-off: mapping templates (VTL) can be harder to debug than Lambda code

### Mapping Templates

Mapping templates transform the API Gateway request into the format the backend service expects, and transform the response back. Example for the DynamoDB GetItem:

**Request template** — transforms the path parameter into a DynamoDB GetItem request:
```json
{
  "TableName": "week8-tasks-dev",
  "Key": {
    "taskId": { "S": "$input.params('taskId')" }
  }
}
```

**Response template** — transforms DynamoDB's attribute-value format into clean JSON:
```velocity
#set($item = $input.path('$.Item'))
{
  "taskId": "$item.taskId.S",
  "title": "$item.title.S",
  "status": "$item.status.S"
}
```

## Part 2: GraphQL API (AppSync)

### Features Implemented

| Feature | Details |
|---------|---------|
| Schema | Queries, Mutations, Subscriptions, Enums, Input types |
| DynamoDB Data Source | getTask, listTasks, deleteTask resolvers |
| HTTP Data Source | getRandomJoke — calls external REST API from GraphQL |
| Lambda Data Source | createTask, updateTask — complex mutation logic |
| Subscriptions | Real-time updates on create, update, delete |
| JS Resolvers | All resolvers use AppSync JS runtime (not VTL) |

### Deploy

```bash
cd graphql-api
sam build
sam deploy --guided
```

### Test via AppSync Console

1. Go to AWS Console → AppSync → week8-tasks-graphql-dev → Queries
2. Run these queries:

**Create a task (Lambda data source):**
```graphql
mutation {
  createTask(input: {
    title: "Learn AppSync"
    description: "GraphQL with multiple data sources"
    priority: 1
  }) {
    taskId
    title
    status
    createdAt
  }
}
```

**List tasks (DynamoDB data source):**
```graphql
query {
  listTasks {
    taskId
    title
    status
    priority
    createdAt
  }
}
```

**Get a random joke (HTTP data source):**
```graphql
query {
  getRandomJoke {
    setup
    punchline
  }
}
```

**Update a task (Lambda data source):**
```graphql
mutation {
  updateTask(input: {
    taskId: "<TASK_ID>"
    status: IN_PROGRESS
    priority: 5
  }) {
    taskId
    title
    status
    priority
    updatedAt
  }
}
```

**Subscribe to new tasks (real-time):**
```graphql
subscription {
  onCreateTask {
    taskId
    title
    status
  }
}
```
Open this subscription in one tab, then create a task in another tab — the subscription tab will receive the new task in real-time.

### Three Data Sources Demonstrated

| Data Source | Resolvers | Why This Data Source |
|-------------|-----------|-------------------|
| DynamoDB | getTask, listTasks, deleteTask | Simple CRUD — direct mapping, no compute needed |
| Lambda | createTask, updateTask | Complex logic — UUID generation, dynamic update expressions |
| HTTP | getRandomJoke | External API integration — AppSync acts as a gateway |

## Part 3: Bonus — AppSync Event API

The Event API provides a simple pub/sub pattern without needing a full GraphQL schema.

### Deploy

```bash
cd event-api
sam build
sam deploy --guided
```

### Test

```bash
# Publish an event
chmod +x test-publish.sh
./test-publish.sh <HTTP_ENDPOINT> <API_KEY>
```

Subscribe via the AppSync console: AppSync → Event APIs → week8-task-events → Subscribe tab → subscribe to `tasks/updates`.

## REST vs GraphQL — Comparison

| Aspect | REST (API Gateway) | GraphQL (AppSync) |
|--------|-------------------|-------------------|
| **Data Fetching** | Fixed response per endpoint | Client specifies exactly what fields it needs |
| **Over-fetching** | Common — endpoint returns all fields | Eliminated — query only requested fields |
| **Under-fetching** | Common — may need multiple calls | Eliminated — get related data in one query |
| **Versioning** | URL versioning (v1, v2) or headers | Schema evolution — add fields without breaking clients |
| **Caching** | HTTP caching (CDN, browser) | AppSync built-in caching per resolver |
| **Real-time** | Requires WebSocket API separately | Built-in subscriptions |
| **Tooling** | OpenAPI/Swagger, Postman, curl | GraphQL Playground, Apollo, schema introspection |
| **Learning Curve** | Lower — familiar HTTP methods | Higher — schema, resolvers, query language |
| **Direct Integrations** | VTL mapping templates | JS/VTL resolvers |
| **Best For** | Public APIs, simple CRUD, microservices | Mobile/frontend apps, complex data relationships, real-time |

### When to Use REST

- Public-facing APIs where consumers expect standard HTTP conventions
- Simple CRUD operations with predictable response shapes
- When you want to leverage HTTP caching (CDN, browser cache)
- Microservice-to-microservice communication
- When direct service integrations can eliminate Lambda entirely

### When to Use GraphQL

- Mobile or frontend applications that need flexible data fetching
- APIs with complex, nested data relationships
- When clients need real-time updates (subscriptions)
- When different clients need different views of the same data
- Rapid frontend development — frontend team can query what they need without backend changes

## Development Learnings

1. **OpenAPI-first development** — Defining the API contract in OpenAPI before implementing forces you to think about the API design upfront. The same spec can be used for documentation (SwaggerHub/ReadMe), testing (Postman), and deployment (API Gateway).

2. **Direct integrations are powerful** — For simple operations like DynamoDB GetItem or SQS SendMessage, there's no reason to involve Lambda. Direct integrations are faster, cheaper, and more reliable. The trade-off is VTL mapping templates, which have a steeper learning curve.

3. **AppSync JS resolvers > VTL** — AppSync's JavaScript resolver runtime is much more readable and debuggable than VTL. For new projects, always use JS resolvers.

4. **Multiple data sources in AppSync** — Being able to combine DynamoDB, Lambda, and HTTP data sources in a single GraphQL API is powerful. Each resolver can use the most appropriate data source for its use case.

5. **Subscriptions are trivial in AppSync** — Adding real-time capabilities with `@aws_subscribe` is remarkably simple compared to building WebSocket infrastructure manually.

6. **REST and GraphQL aren't competing** — They solve different problems. Many production architectures use both: REST for public APIs and service-to-service communication, GraphQL for frontend-facing APIs with complex data needs.

## Cleanup

```bash
# Delete REST API stack
cd rest-api && sam delete --no-prompts

# Delete GraphQL API stack
cd ../graphql-api && sam delete --no-prompts

# Delete Event API stack
cd ../event-api && sam delete --no-prompts
```
