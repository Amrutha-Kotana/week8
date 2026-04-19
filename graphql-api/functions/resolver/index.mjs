import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.TABLE_NAME;

export const handler = async (event) => {
  console.log("Event:", JSON.stringify(event));
  const { field, arguments: args } = event;

  if (field === "createTask") {
    const task = {
      taskId: randomUUID(),
      title: args.input.title,
      description: args.input.description || "",
      status: "PENDING",
      priority: args.input.priority || 0,
      createdAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: task }));
    return JSON.stringify(task);
  }

  if (field === "updateTask") {
    const { taskId, ...updates } = args.input;
    const expressions = [];
    const names = {};
    const values = {};

    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        expressions.push(`#${key} = :${key}`);
        names[`#${key}`] = key;
        values[`:${key}`] = value;
      }
    });

    expressions.push("#updatedAt = :updatedAt");
    names["#updatedAt"] = "updatedAt";
    values[":updatedAt"] = new Date().toISOString();

    const result = await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { taskId },
        UpdateExpression: `SET ${expressions.join(", ")}`,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: "ALL_NEW",
      })
    );

    return JSON.stringify(result.Attributes);
  }

  throw new Error(`Unknown field: ${field}`);
};
