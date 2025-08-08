const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@mdaribhasan.9r6lzx5.mongodb.net/?retryWrites=true&w=majority&appName=MdAribHasan`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();
    const database = client.db("usersdb");
    const usersCollection = database.collection("users");

    // Get all tasks, optionally filtered by user email
    app.get("/users", async (req, res) => {
      try {
        const email = req.query.email;
        let query = {};
        if (email) {
          query = { userEmail: { $regex: new RegExp(`^${email}$`, "i") } };
        }
        const cursor = usersCollection.find(query).sort({ deadline: 1 });
        const result = await cursor.toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: "Failed to fetch users/tasks", error });
      }
    });

    // Get single task by ID
    app.get("/users/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await usersCollection.findOne(query);
        if (!result) {
          return res.status(404).send({ message: "Task not found" });
        }
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: "Failed to fetch task", error });
      }
    });

    // Create new task
    app.post("/users", async (req, res) => {
      try {
        const task = req.body;
        const result = await usersCollection.insertOne(task);
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: "Failed to create task", error });
      }
    });

    // Update task
    app.put("/users/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const filter = { _id: new ObjectId(id) };
        const task = req.body;

        const updatedDoc = {
          $set: {
            taskTitle: task.taskTitle,
            category: task.category,
            description: task.description,
            budget: task.budget,
            deadline: task.deadline,
            userEmail: task.userEmail,
            userName: task.userName,
          },
        };

        const options = { upsert: false };
        const result = await usersCollection.updateOne(
          filter,
          updatedDoc,
          options
        );

        if (result.matchedCount === 0) {
          return res.status(404).send({ message: "Task not found" });
        }

        res.send({ message: "Task updated successfully" });
      } catch (error) {
        res.status(500).send({ message: "Failed to update task", error });
      }
    });

    // Delete task
    app.delete("/users/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await usersCollection.deleteOne(query);
        if (result.deletedCount === 0) {
          return res.status(404).send({ message: "Task not found" });
        }
        res.send({ message: "Task deleted successfully" });
      } catch (error) {
        res.status(500).send({ message: "Failed to delete task", error });
      }
    });

    // PATCH /users/:id/bid - upsert bid (update if exists, else push)
    app.patch("/users/:id/bid", async (req, res) => {
      try {
        const id = req.params.id;
        const { email, amount } = req.body;

        if (!email || amount === undefined) {
          return res
            .status(400)
            .send({ message: "Email and amount are required" });
        }

        const filter = { _id: new ObjectId(id) };

        // Check if bid already exists
        const existing = await usersCollection.findOne({
          _id: new ObjectId(id),
          "bids.email": email,
        });

        if (existing) {
          return res.status(409).send({ message: "User already placed a bid" });
        }

        // Add new bid
        const pushResult = await usersCollection.updateOne(filter, {
          $push: {
            bids: {
              email,
              amount,
              date: new Date(),
            },
          },
        });

        if (pushResult.modifiedCount === 0) {
          return res
            .status(404)
            .send({ message: "Task not found or not updated" });
        }

        res.send({ message: "Bid submitted successfully" });
      } catch (error) {
        console.error("Bid submit error:", error);
        res.status(500).send({ message: "Failed to submit bid", error });
      }
    });

    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. Connected to MongoDB!");

    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  } catch (err) {
    console.error(err);
  }
}

run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Simple CRUD server running");
});
