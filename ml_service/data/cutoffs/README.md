# Official Exam Cutoff CSV Files

Place verified, official cutoff CSV files in this directory. **Do not add fabricated, estimated, or synthetic records.**

## Supported Exams
- `EAMCET` / `EAPCET`
- `NEET`
- `PGCET`

## Required CSV Header (exact column names)
```csv
exam,institution,course,category,gender,round,year,cutoff,source_url
```

| Column | Description | Example |
|---|---|---|
| `exam` | Exam identifier (`EAMCET`, `EAPCET`, `NEET`, or `PGCET`) | `EAPCET` |
| `institution` | Official college or university name | (official name from counselling authority) |
| `course` | Program / branch name | `Computer Science and Engineering` |
| `category` | Official reservation category | `OC`, `BC-A`, `SC`, `ST`, `GENERAL`, `GM` |
| `gender` | Gender quota as published | `Boys`, `Girls`, `All`, `Male`, `Female` |
| `round` | Counselling round / phase | `Round 1`, `Phase 1`, `Mop-up` |
| `year` | Counselling year (4 digits) | `2025` |
| `cutoff` | Official closing rank or score (numeric) | `12450` |
| `source_url` | Direct official government / counselling authority URL | `https://...` |

## Empty / Missing Data Policy
If no CSV files are present here or no official row matches a query, AdmitAI returns:
> **"Official data not available"**

The exam cutoff checker is strictly a CSV lookup and never uses the ML admission prediction model.
