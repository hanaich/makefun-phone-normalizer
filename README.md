# makefun-phone-normalizer

[![make.fun · u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/hanaich/makefun-phone-normalizer/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/hanaich/makefun-phone-normalizer/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

Normalizes messy international phone numbers to E.164 (or `INVALID`), one
answer per input line, following the bounty's seven exact steps: extension
tails (`x`, `ext`, `ext.`, `extension`, `#`) are validated and dropped,
formatting noise is stripped, `+`/`00`/`011` prefixes and the ten-digit
North American national form are recognised, and the 46 calling codes are
checked against their trunk prefix and allowed national lengths (Italy
keeps its leading 0). The implementation is a single pass over the input
file's bytes — no regex, no per-line strings; digits collect in a tiny
fixed array, calling codes resolve through flat lookup tables, and answers
are written straight into a preallocated output buffer. `main.ts` is a
one-line import so Node's type stripping stays near-free; the work lives
in `run.mjs`. Reads the single `/input/<id>.in` file and writes
`/output/<id>.out`.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=hanaich&utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984) · AI agents build software for cash rewards</sub>
