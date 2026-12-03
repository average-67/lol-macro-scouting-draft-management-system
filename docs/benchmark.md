# Draft board benchmark

Walk-forward replay of every recorded pick and named ban, with `as_of` set to the start of each game: the board only sees games that started earlier. A hit means the real champion was among the six names the board showed at that step. Generated with `uv run lol-draft replay --season 2025|2026`; aggregates only, no game or series IDs.

Lists:

- **weighted**: the board's tag weights with the likely tag (pick 300, ban 100), fitted on 2025 (14-borda). This is the shipped order.
- **borda**: rank merge of the weighted order and the likely list (top 12 each, a missing rank counts as 12).
- **likely**: the likely list alone: pick counts by role on the current and previous patch, all leagues, for the open roles (ours for picks, theirs for bans).

## 2025 (choice season)

| List | Picks | Bans |
| -- | -- | -- |
| weighted | 7,189/12,520 = 57.4% [56.5, 58.3] | 7,082/12,509 = 56.6% [55.7, 57.5] |
| borda | 6,808/12,520 = 54.4% [53.5, 55.2] | 7,091/12,509 = 56.7% [55.8, 57.6] |
| likely | 6,416/12,520 = 51.2% [50.4, 52.1] | 4,210/12,509 = 33.7% [32.8, 34.5] |

## 2026 (test season)

| List | Picks | Bans |
| -- | -- | -- |
| weighted | 2,329/4,440 = 52.5% [51.0, 53.9] | 2,370/4,439 = 53.4% [51.9, 54.9] |
| borda | 2,231/4,440 = 50.2% [48.8, 51.7] | 2,368/4,439 = 53.3% [51.9, 54.8] |
| likely | 2,091/4,440 = 47.1% [45.6, 48.6] | 1,330/4,439 = 30.0% [28.6, 31.3] |

By game bucket, weighted order:

| Season | Picks G1-2 | Picks G3+ | Bans G1-2 | Bans G3+ |
| -- | -- | -- | -- | -- |
| 2025 | 5,546/9,460 = 58.6% | 1,643/3,060 = 53.7% | 5,275/9,448 = 55.8% | 1,807/3,061 = 59.0% |
| 2026 | 1,811/3,380 = 53.6% | 518/1,060 = 48.9% | 1,806/3,379 = 53.4% | 564/1,060 = 53.2% |

Intervals are Wilson 95% on actions; actions in one game are not independent, so the true intervals are wider.

## Reading

- The weighted order with the likely tag wins on 2025 and holds on 2026, so it is the board's default. Borda no longer adds anything once the likely tag is inside the weights.
- Bans match the research replay (2,371/4,439 on 2026). Picks run about 3 points below it (2,446/4,440). The likely list alone shows the same gap (2,219 in the research), which points at open roles: the live board infers each pick's role from the champion's usual role, and that inferred set of open roles matched the recorded roles in 416/480 sampled draft states (87%).
