# Synergist Data Integration

A Node.js ETL (Extract, Transform, Load) pipeline that fetches data from the Synergist REST API, filters it to a defined schema, and saves it ready for loading into Microsoft Dataverse.

---

## What This Does

1. **Fetches** raw data from multiple Synergist API endpoints
2. **Saves** raw data as reference/backup files
3. **Filters** only the columns defined in the schema
4. **Saves** clean filtered files ready for Dataverse import

---

## Entities Covered

| Entity | Source API | Records |
|---|---|---|
| Client | `/clients.json` | ~420 |
| Engagement | `/jobs.json` | ~1,537 |
| Job_Type | `/jobs.json?action=jobtypes` | ~91 |
| Currency | `/jobs.json?action=currencies` | ~3 |
| Staff_Grade | `/activities.json?action=chargecodes` | ~17 |
| Engagement_Forecast | `/timesummary.json` | ~147,126 |
| Phase_Type | `/stages.json` | ~919 |
| Phase | `/phases.json` | ~9,873 |
| Timesheet | `/time.json` | ~289,435 |
| Resource_Team | `/activities.json?action=teams` | ~10 |
| Task | `/tspending.json?action=taskdescslist` | - |
| Engagement_Status | Derived from Engagement data | - |

---

## Project Structure

```
Data_Integration/
├── filterData.js        ← Main script
├── package.json
├── .gitignore
└── output/              ← Generated files (gitignored)
    ├── raw_clients.json
    ├── raw_engagements.json
    ├── raw_phases.json
    ├── raw_timesheets.json
    ├── raw_teams.json
    ├── raw_tasks.json
    ├── raw_job_types.json
    ├── filtered_clients.json
    ├── filtered_engagements.json
    ├── filtered_phases.json
    ├── filtered_timesheets.json
    ├── filtered_resource_teams.json
    ├── filtered_tasks.json
    ├── filtered_job_types.json
    ├── filtered_engagement_status.json
    └── mapping.json
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) v14 or higher
- Access to a Synergist server with API credentials

---

## Setup

1. Clone the repository
```bash
git clone https://github.com/YOUR_USERNAME/synergist-data-integration.git
cd synergist-data-integration
```

2. Install dependencies
```bash
npm install
```

3. Update credentials in `filterData.js`
```javascript
const BASE_URL = 'https://YOUR_SERVER.synergist.cloud/jsonapi';
const USER     = 'YOUR_USERNAME';
const PASSWORD = 'YOUR_PASSWORD';
const COMPANY  = 1;
```

4. Run the script
```bash
node filterData.js
```

---

## Output Files

### Raw Files
Exact data as returned by the Synergist API — untouched, used as backup/reference.

### Filtered Files
Only the columns defined in the schema are kept. These are the files to be loaded into Dataverse.

### mapping.json
A parent-child mapping of Clients → Engagements using `clientCode` as the bridge key. Used when Dataverse is ready to establish the FK relationship between Client and Engagement.

---

## How It Connects to Dataverse

```
Step 1 → Load filtered_clients.json into Dataverse Client table
              Dataverse generates its own IDs

Step 2 → Load filtered_engagements.json into Dataverse Engagement table
              Client_id column is empty at this point

Step 3 → Run mapping script (to be built once Dataverse is ready)
              Uses clientCode from mapping.json to look up Dataverse Client ID
              Fills Client_id in each Engagement

Step 4 → Parent-Child relationship established ✅
```

---

## Entities Pending (Need Synergist Admin Access)

| Entity | Reason |
|---|---|
| Staff_Master | Permission denied on `/resources.json` |
| Rate_Type | No dedicated API endpoint found |
| Quote | Requires job number per API call |

---

## Tech Stack

- **Node.js** — Runtime
- **axios** — HTTP requests to Synergist API
- **Synergist REST API v4** — Data source
- **Microsoft Dataverse** — Target (pending)
