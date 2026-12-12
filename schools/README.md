# School deployment descriptors

One small JSON file per school installation, e.g. `schools/ladybird.json`. These files are **public metadata only**
(name, host, URL). **Never put passwords, database URLs, API keys or tokens here** - those live only in that school's
own Netlify/Vercel environment variables.

```json
{
  "slug": "ladybird",
  "name": "Ladybird Schools",
  "provider": "netlify",
  "url": "https://ladybird.example.com",
  "branch": "main",
  "projectId": "optional non-secret project/site id",
  "enabled": true
}
```

* `provider`: `netlify` | `vercel` | `other`
* Files starting with `_` (like `_example.json`) are ignored.
* The **Deploy health** GitHub Action reads every file here after each push, waits for that school's live site to report
  the new commit, checks `/.netlify/functions/health?deep=1` (the school's own database answers `SELECT 1`), and writes one
  status table. Each school is checked independently: one failing school never stops the others.
* To add a school: create its host project (connected to this same repo), then add one file here and push.
