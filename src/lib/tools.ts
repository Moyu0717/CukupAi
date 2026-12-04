import type { ToolDef } from "./llm";
import { CATEGORIES } from "./validate";

// The tools Milo can call. Amounts are in RM; the backend converts and checks everything.

export const WRITE_TOOLS = [
  "record_transaction", "create_event", "create_receivable", "settle_receivable",
  "delete_transaction", "cancel_event", "add_yearly_item", "delete_receivable",
] as const;
export type WriteTool = (typeof WRITE_TOOLS)[number];
/** Write tools whose proposal needs no database lookup, so propose() stays pure. */
export type SyncWriteTool = Exclude<WriteTool, "delete_transaction">;

export const TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "record_transaction",
      description:
        "Record money the user has ALREADY spent or received. Not for plans or hypotheticals. Always pick the closest category from the list — spending on a trip or plan is transport or entertainment, not other.",
      parameters: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["expense", "income"], description: "required. Any spending (food, transport, shopping, bills…) is \"expense\"; only money coming in (allowance, salary, refund, someone paying you back) is \"income\"." },
          amount: { type: "number", description: "Amount in RM" },
          category: { type: "string", enum: [...CATEGORIES] },
          note: { type: "string", description: "Short description, e.g. 'lunch'" },
          date: { type: "string", description: "YYYY-MM-DD, default today" },
          event_name: { type: "string", description: "Name of the planned event this payment is for, e.g. 'KL trip'. Optional." },
        },
        required: ["type", "amount", "category"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_transaction",
      description: "Delete a recorded transaction that is wrong (mistake or duplicate). The balance goes back to what it was. Use the id from the recent transactions list, or 'last' for the most recent one.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "Transaction id, or 'last' for the most recent transaction" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "cancel_event",
      description: "Cancel a planned future event by name. It stops reserving money; spending already recorded stays.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Name of the planned event, e.g. 'KL trip'" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_yearly_item",
      description:
        "Add a cost that comes every year on the same date: a birthday gift, an anniversary, a yearly subscription. Give the person's or item's name only (e.g. 'Mum' or 'Netflix') — never include the word 'birthday'.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          month: { type: "number", description: "1-12" },
          day: { type: "number", description: "Day of the month" },
          budget: { type: "number", description: "Yearly budget in RM" },
          relation: { type: "string", description: "Type of item: 'custom' for a general yearly item (default), or e.g. 'parent'/'friend' for a person's birthday" },
        },
        required: ["name", "month", "day", "budget"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_receivable",
      description: "Delete a pending money reminder (the user no longer expects that person to pay back). Money already received stays.",
      parameters: {
        type: "object",
        properties: {
          who: { type: "string", description: "Must match a name in the pending money list" },
        },
        required: ["who"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_event",
      description: "Plan a future activity that will cost money (trip, competition, birthday dinner). Only call when name, date and budget are known.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          date: { type: "string", description: "YYYY-MM-DD" },
          budget: { type: "number", description: "Total budget in RM" },
          paid: { type: "number", description: "Amount already paid in RM, default 0" },
        },
        required: ["name", "date", "budget"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_receivable",
      description: "Someone owes the user money (friend repayment, pending refund). If the user paid for a friend, also call record_transaction for the expense.",
      parameters: {
        type: "object",
        properties: {
          who: { type: "string" },
          amount: { type: "number", description: "RM" },
          expected_date: { type: "string", description: "YYYY-MM-DD when they expect to get it" },
        },
        required: ["who", "amount"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "settle_receivable",
      description: "The user has actually RECEIVED money someone owed them.",
      parameters: {
        type: "object",
        properties: {
          who: { type: "string", description: "Must match a name in the pending money list" },
          amount: { type: "number", description: "RM actually received" },
        },
        required: ["who", "amount"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "simulate",
      description: "Answer 'what if' or 'how much can I still spend' questions. Changes nothing.",
      parameters: {
        type: "object",
        properties: {
          extra_spend: { type: "number", description: "Extra purchase in RM, e.g. 100 for shoes" },
          assume_receivables_on_time: { type: "boolean", description: "Assume people pay back on time" },
          event_budget_overrides: {
            type: "object",
            description: "Map of event id to a new budget in RM",
            additionalProperties: { type: "number" },
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "rewind",
      description: "Time rewind: 'what if I had NOT bought X' about PAST spending. Changes nothing. Use keyword for a specific item (e.g. 'bubble tea'), category for a whole kind of spending.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Word to find in past transaction notes, e.g. 'bubble tea'" },
          category: { type: "string", enum: [...CATEGORIES] },
          days: { type: "number", description: "How many days back to look, default 30" },
        },
      },
    },
  },
];
