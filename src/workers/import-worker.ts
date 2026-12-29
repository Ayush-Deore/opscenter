import "dotenv/config";
import { Worker } from "bullmq";
import {
  getRedisConnection,
  processCustomerImportJob,
  type CustomerImportJobPayload,
} from "@/modules/imports-exports/queue";

const worker = new Worker<CustomerImportJobPayload>(
  "customer-imports",
  async (job) => {
    await processCustomerImportJob(job.data);
  },
  { connection: getRedisConnection() }
);

worker.on("completed", (job) => {
  console.log(`[import-worker] Completed job ${job.id}`);
});

worker.on("failed", (job, err) => {
  console.error(`[import-worker] Job ${job?.id} failed:`, err);
});

console.log("[import-worker] Listening on queue: customer-imports");
