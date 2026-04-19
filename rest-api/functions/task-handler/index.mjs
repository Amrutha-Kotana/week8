import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.TABLE_NAME;

export const handler = async (event) => {
  const { httpMethod, path } = event;

  try {
    if (httpMethod === "POST" && path === "/tasks") {
      const body = JSON.parse(event.body);
      const task = {
        taskId: randomUUID(),
        title: body.title,
        description: body.description || "",
        status: "PENDING",
        createdAt: new Date().toISOString(),
      };

      await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: task }));

      return {
        statusCode: 201,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(task),
      };
    }

    if (httpMethod === "GET" && path === "/tasks") {
      const result = await docClient.send(new ScanCommand({ TableName: TABLE_NAME, Limit: 50 }));
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.Items),
      };
    }

    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Invalid route" }),
    };
  } catch (error) {
    console.error("Error:", error);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Internal server error" }),
    };
  }
};
