# Referee scores

Benchmark: `v1` (72 items)

| System | Intent acc [95% CI] | CRITICAL recall | LLM calls / 1k | Cost / 1k msgs | p50 latency |
|---|---:|---:|---:|---:|---:|
| farhang | 0.8472 [0.7639, 0.9306] | 1.0000 [1.0000, 1.0000] | 138.8889 | 0.0000 | 2.6770 |
| llm-deepseek/deepseek-v4.1-flash | 0.9444 [0.8889, 0.9861] | 0.9000 [0.6667, 1.0000] | 1000.0000 | 0.1169 | 1576.4215 |
| llm-google/gemma-4-31b-it | 0.9861 [0.9583, 1.0000] | 0.9000 [0.6667, 1.0000] | 1000.0000 | 0.2403 | 2173.8840 |
| llm-qwen/qwen3.8-27b | 0.9306 [0.8611, 0.9861] | 0.9000 [0.6667, 1.0000] | 1000.0000 | 0.3551 | 1669.1320 |

## farhang

Invalid items: 0 (benchmark 0, missing 0, extra 0, duplicate 0).

### Token LID

Accuracy: —; macro-F1: —; UR/EN-only accuracy: —.

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| UR | — | — | — |
| EN | — | — | — |
| OTH | — | — | — |

### Intent per-label scores

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| account_blocked | 0.6667 [0.2500, 1.0000] | 0.8000 [0.3333, 1.0000] | 0.7273 [0.3333, 1.0000] |
| balance_inquiry | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| bill_payment_issue | 0.7500 [0.0000, 1.0000] | 1.0000 [0.0000, 1.0000] | 0.8571 [0.0000, 1.0000] |
| card_activation_pin | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| card_block | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| charges_dispute | 1.0000 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] | 0.8571 [0.0000, 1.0000] |
| complaint_status | 1.0000 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] | 0.8571 [0.0000, 1.0000] |
| fraud_report | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| login_otp_issue | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| out_of_scope | 0.3750 [0.0000, 0.7500] | 0.6000 [0.0000, 1.0000] | 0.4615 [0.0000, 0.7692] |
| refund_request | 1.0000 [1.0000, 1.0000] | 0.8333 [0.4982, 1.0000] | 0.9091 [0.6650, 1.0000] |
| statement_request | 1.0000 [0.0000, 1.0000] | 0.4000 [0.0000, 1.0000] | 0.5714 [0.0000, 1.0000] |
| talk_to_human | 1.0000 [0.0000, 1.0000] | 0.6000 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] |
| transfer_failed | 0.6667 [0.2437, 1.0000] | 1.0000 [1.0000, 1.0000] | 0.8000 [0.3917, 1.0000] |
| unauthorized_transaction | 0.8000 [0.3333, 1.0000] | 1.0000 [1.0000, 1.0000] | 0.8889 [0.5000, 1.0000] |

### Urgency and routing

CRITICAL precision: 0.9091 [0.7000, 1.0000]; HANDLE precision: 0.9216 [0.8399, 0.9811].

Route shares: HANDLE 0.7083, LLM 0.1389, HUMAN_PRIORITY 0.1528.

### Intent confusion matrix

| Gold \ Predicted | account_blocked | balance_inquiry | bill_payment_issue | card_activation_pin | card_block | charges_dispute | complaint_status | fraud_report | login_otp_issue | out_of_scope | refund_request | statement_request | talk_to_human | transfer_failed | unauthorized_transaction |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| account_blocked | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| balance_inquiry | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| bill_payment_issue | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_activation_pin | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_block | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| charges_dispute | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| complaint_status | 1 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| fraud_report | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| login_otp_issue | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| out_of_scope | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| refund_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 1 | 0 |
| statement_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 2 | 0 | 0 | 0 |
| talk_to_human | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 3 | 0 | 0 |
| transfer_failed | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 |
| unauthorized_transaction | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |

## llm-deepseek/deepseek-v4.1-flash

Invalid items: 0 (benchmark 0, missing 0, extra 0, duplicate 0).

### Token LID

Accuracy: —; macro-F1: —; UR/EN-only accuracy: —.

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| UR | — | — | — |
| EN | — | — | — |
| OTH | — | — | — |

### Intent per-label scores

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| account_blocked | 0.8333 [0.5000, 1.0000] | 1.0000 [1.0000, 1.0000] | 0.9091 [0.6667, 1.0000] |
| balance_inquiry | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| bill_payment_issue | 0.7500 [0.0000, 1.0000] | 1.0000 [0.0000, 1.0000] | 0.8571 [0.0000, 1.0000] |
| card_activation_pin | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| card_block | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| charges_dispute | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] |
| complaint_status | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| fraud_report | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| login_otp_issue | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| out_of_scope | 1.0000 [0.0000, 1.0000] | 0.6000 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] |
| refund_request | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| statement_request | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| talk_to_human | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| transfer_failed | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| unauthorized_transaction | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] |

### Urgency and routing

CRITICAL precision: 0.9000 [0.6667, 1.0000]; HANDLE precision: —.

Route shares: HANDLE 0.0000, LLM 1.0000, HUMAN_PRIORITY 0.0000.

### Intent confusion matrix

| Gold \ Predicted | account_blocked | balance_inquiry | bill_payment_issue | card_activation_pin | card_block | charges_dispute | complaint_status | fraud_report | login_otp_issue | out_of_scope | refund_request | statement_request | talk_to_human | transfer_failed | unauthorized_transaction |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| account_blocked | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| balance_inquiry | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| bill_payment_issue | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_activation_pin | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_block | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| charges_dispute | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| complaint_status | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| fraud_report | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| login_otp_issue | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| out_of_scope | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| refund_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 |
| statement_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| talk_to_human | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| transfer_failed | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 |
| unauthorized_transaction | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |

## llm-google/gemma-4-31b-it

Invalid items: 0 (benchmark 0, missing 0, extra 0, duplicate 0).

### Token LID

Accuracy: —; macro-F1: —; UR/EN-only accuracy: —.

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| UR | — | — | — |
| EN | — | — | — |
| OTH | — | — | — |

### Intent per-label scores

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| account_blocked | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| balance_inquiry | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| bill_payment_issue | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| card_activation_pin | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| card_block | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| charges_dispute | 0.8000 [0.3125, 1.0000] | 1.0000 [1.0000, 1.0000] | 0.8889 [0.4750, 1.0000] |
| complaint_status | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| fraud_report | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| login_otp_issue | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| out_of_scope | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| refund_request | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| statement_request | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| talk_to_human | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| transfer_failed | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| unauthorized_transaction | 1.0000 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] | 0.8571 [0.0000, 1.0000] |

### Urgency and routing

CRITICAL precision: 1.0000 [1.0000, 1.0000]; HANDLE precision: —.

Route shares: HANDLE 0.0000, LLM 1.0000, HUMAN_PRIORITY 0.0000.

### Intent confusion matrix

| Gold \ Predicted | account_blocked | balance_inquiry | bill_payment_issue | card_activation_pin | card_block | charges_dispute | complaint_status | fraud_report | login_otp_issue | out_of_scope | refund_request | statement_request | talk_to_human | transfer_failed | unauthorized_transaction |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| account_blocked | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| balance_inquiry | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| bill_payment_issue | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_activation_pin | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_block | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| charges_dispute | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| complaint_status | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| fraud_report | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| login_otp_issue | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| out_of_scope | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| refund_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 |
| statement_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| talk_to_human | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| transfer_failed | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 |
| unauthorized_transaction | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |

## llm-qwen/qwen3.8-27b

Invalid items: 0 (benchmark 0, missing 0, extra 0, duplicate 0).

### Token LID

Accuracy: —; macro-F1: —; UR/EN-only accuracy: —.

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| UR | — | — | — |
| EN | — | — | — |
| OTH | — | — | — |

### Intent per-label scores

| Label | Precision | Recall | F1 |
|---|---:|---:|---:|
| account_blocked | 0.8333 [0.5000, 1.0000] | 1.0000 [1.0000, 1.0000] | 0.9091 [0.6667, 1.0000] |
| balance_inquiry | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| bill_payment_issue | 0.7500 [0.0000, 1.0000] | 1.0000 [0.0000, 1.0000] | 0.8571 [0.0000, 1.0000] |
| card_activation_pin | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| card_block | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| charges_dispute | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] |
| complaint_status | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| fraud_report | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| login_otp_issue | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| out_of_scope | 0.7500 [0.0000, 1.0000] | 0.6000 [0.0000, 1.0000] | 0.6667 [0.0000, 1.0000] |
| refund_request | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| statement_request | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| talk_to_human | 1.0000 [1.0000, 1.0000] | 0.8000 [0.3333, 1.0000] | 0.8889 [0.5000, 1.0000] |
| transfer_failed | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] | 1.0000 [1.0000, 1.0000] |
| unauthorized_transaction | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] | 0.7500 [0.0000, 1.0000] |

### Urgency and routing

CRITICAL precision: 0.9000 [0.6667, 1.0000]; HANDLE precision: —.

Route shares: HANDLE 0.0000, LLM 1.0000, HUMAN_PRIORITY 0.0000.

### Intent confusion matrix

| Gold \ Predicted | account_blocked | balance_inquiry | bill_payment_issue | card_activation_pin | card_block | charges_dispute | complaint_status | fraud_report | login_otp_issue | out_of_scope | refund_request | statement_request | talk_to_human | transfer_failed | unauthorized_transaction |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| account_blocked | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| balance_inquiry | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| bill_payment_issue | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_activation_pin | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| card_block | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| charges_dispute | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| complaint_status | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| fraud_report | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| login_otp_issue | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| out_of_scope | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| refund_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 |
| statement_request | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| talk_to_human | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 4 | 0 | 0 |
| transfer_failed | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 |
| unauthorized_transaction | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |

## Exact McNemar comparisons

| Pair | b | c | p |
|---|---:|---:|---:|
| farhang vs llm-deepseek/deepseek-v4.1-flash | 1 | 8 | 0.0391 |
| farhang vs llm-google/gemma-4-31b-it | 1 | 11 | 0.0063 |
| farhang vs llm-qwen/qwen3.8-27b | 1 | 7 | 0.0703 |
| llm-deepseek/deepseek-v4.1-flash vs llm-google/gemma-4-31b-it | 0 | 3 | 0.2500 |
| llm-deepseek/deepseek-v4.1-flash vs llm-qwen/qwen3.8-27b | 1 | 0 | 1.0000 |
| llm-google/gemma-4-31b-it vs llm-qwen/qwen3.8-27b | 4 | 0 | 0.1250 |
