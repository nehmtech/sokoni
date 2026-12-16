// THE ORDER LIFE-CYCLE as the frontend sees it.
// The real rules live on the server (backend/core/orders.py); this file only
// decides which words and buttons to show.
//
//   pending -> confirmed -> processing -> shipped -> delivered

export const STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"];

export const STATUS_LABELS = {
  pending: "Awaiting confirmation",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// the buttons offered for an item or order that has this status
export const NEXT_STEPS = {
  pending: [["confirmed", "Confirm"], ["cancelled", "Reject"]],
  confirmed: [["processing", "Start processing"], ["cancelled", "Cancel"]],
  processing: [["shipped", "Mark shipped"], ["cancelled", "Cancel"]],
  shipped: [["delivered", "Mark delivered"]],
};
