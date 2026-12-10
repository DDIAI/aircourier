import type { OrderStatus } from '@aircourier/core';

/** Plain-language labels and "what happens next" text, shared by web and mobile. */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  matched: 'Matched',
  payment_pending: 'Awaiting payment',
  paid: 'Paid',
  shipped_to_traveller: 'On its way to the traveller',
  traveller_received: 'With the traveller',
  in_transit: 'In the air',
  posted_locally: 'Posted locally',
  delivered: 'Delivered',
  completed: 'Completed',
  disputed: 'In dispute',
  cancelled: 'Cancelled',
};

export const NEXT_STEP: Record<OrderStatus, { buyer: string; traveller: string }> = {
  matched: { buyer: 'Pay to confirm. Your money is held until the item reaches you.', traveller: 'Waiting for the buyer to pay.' },
  payment_pending: { buyer: 'Finish paying to confirm.', traveller: 'Waiting for the buyer to pay.' },
  paid: { buyer: "Buy the item and ship it to the traveller's address below, then add the tracking number.", traveller: 'The buyer is ordering the item to your address.' },
  shipped_to_traveller: { buyer: 'Waiting for the traveller to receive and inspect it.', traveller: 'When it arrives, open it, check it against the receipt and take photos.' },
  traveller_received: { buyer: 'The traveller has it and has inspected it.', traveller: 'Mark it in transit when you set off. Declare it at customs.' },
  in_transit: { buyer: 'Meet the traveller and give them your handover code.', traveller: "Hand it over and enter the buyer's code, or post it locally." },
  posted_locally: { buyer: 'Confirm when it arrives.', traveller: 'Waiting for the buyer to confirm receipt.' },
  delivered: { buyer: 'Confirm all is well to release payment, or open a dispute.', traveller: 'Payment releases when the buyer confirms, or automatically after 3 days.' },
  completed: { buyer: 'Done. Leave a rating.', traveller: 'Paid. Leave a rating.' },
  disputed: { buyer: 'Our team is reviewing this order.', traveller: 'Our team is reviewing this order.' },
  cancelled: { buyer: 'This order was cancelled.', traveller: 'This order was cancelled.' },
};
