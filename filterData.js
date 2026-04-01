const axios  = require('axios');
const fs     = require('fs');
const path   = require('path');

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const BASE_URL = 'https://mactavish.synergist.cloud/jsonapi';
const USER     = 'Integration.Service';
const PASSWORD = 'Syn020725';
const COMPANY  = 1;
const VERSION  = '4';
const PARAMS   = `version=${VERSION}&user=${USER}&password=${PASSWORD}&company=${COMPANY}`;

// ─── OUTPUT FOLDER ────────────────────────────────────────────────────────────
const OUTPUT_DIR = path.join(__dirname, 'output');
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR);

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function saveJSON(filename, data) {
    fs.writeFileSync(path.join(OUTPUT_DIR, filename), JSON.stringify(data, null, 2));
    console.log(`   💾 Saved: output/${filename}`);
}

async function fetchAPI(url, label, dataKey = 'data') {
    try {
        const res  = await axios.get(url, { timeout: 120000 });
        const data = res.data[dataKey] || res.data.data || [];
        console.log(`   ✅ ${data.length} ${label} fetched`);
        return { success: true, data };
    } catch (err) {
        const msg = err.response?.data?.errorresponse || err.message;
        console.log(`   ❌ ${label} failed → ${msg}`);
        return { success: false, data: [] };
    }
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
async function run() {
    console.log('\n=====================================================');
    console.log('   SYNERGIST DATA INTEGRATION — ALL ENTITIES');
    console.log('=====================================================\n');

    // ── 1. FETCH ALL APIs ────────────────────────────────────────────────────
    console.log('📥 Fetching data from all APIs...\n');

    const [
        clientRes,
        engagementRes,
        phaseRes,
        timesheetRes,
        teamRes,
        taskRes,
        jobTypeRes
    ] = await Promise.all([
        fetchAPI(`${BASE_URL}/clients.json?${PARAMS}`,                              'Clients'),
        fetchAPI(`${BASE_URL}/jobs.json?${PARAMS}`,                                 'Engagements'),
        fetchAPI(`${BASE_URL}/phases.json?${PARAMS}&modelstructure=phaseslist`,     'Phases'),
        fetchAPI(`${BASE_URL}/time.json?${PARAMS}&modelstructure=timesheetslist`,   'Timesheets'),
        fetchAPI(`${BASE_URL}/activities.json?${PARAMS}&action=teams`,              'Resource Teams'),
        fetchAPI(`${BASE_URL}/tspending.json?${PARAMS}&action=taskdescslist`,       'Tasks'),
        fetchAPI(`${BASE_URL}/jobs.json?${PARAMS}&action=jobtypes`,                 'Job Types')
    ]);

    const rawClients     = clientRes.data;
    const rawEngagements = engagementRes.data;
    const rawPhases      = phaseRes.data;
    const rawTimesheets  = timesheetRes.data;
    const rawTeams       = teamRes.data;
    const rawTasks       = taskRes.data;
    const rawJobTypes    = jobTypeRes.data;

    // ── 2. SAVE ALL RAW DATA ─────────────────────────────────────────────────
    console.log('\n💾 Saving raw data...');
    saveJSON('raw_clients.json',     rawClients);
    saveJSON('raw_engagements.json', rawEngagements);
    saveJSON('raw_phases.json',      rawPhases);
    saveJSON('raw_timesheets.json',  rawTimesheets);
    saveJSON('raw_teams.json',       rawTeams);
    saveJSON('raw_tasks.json',       rawTasks);
    saveJSON('raw_job_types.json',   rawJobTypes);

    // ── 3. FILTER EACH ENTITY PER SCHEMA ─────────────────────────────────────
    console.log('\n🔽 Filtering columns per schema...\n');

    // ── CLIENT ────────────────────────────────────────────────────────────────
    // Schema: Id (PK), Code (Text), Name (Text)
    const filteredClients = rawClients.map(c => ({
        Id   : c.clientUuid,
        Code : c.clientCode,
        Name : c.clientName
    }));
    saveJSON('filtered_clients.json', filteredClients);

    // ── ENGAGEMENT ────────────────────────────────────────────────────────────
    // Schema: Id, Job_Number, Client_Code (bridge key), Client_Name,
    //         Job_Description, Job_Type_Id, Case_Lead_Id, Rate_Type_Id,
    //         Rate_Adjustment_Percentage, Rate_Adjustment_Multiplier,
    //         Engagement_Phase_Id, Engagement_Status_Id
    const filteredEngagements = rawEngagements.map(j => ({
        Id                         : j.jobUuid,
        Job_Number                 : j.jobNumber,
        Client_Code                : j.jobClientCode,            // Bridge key for Dataverse mapping
        Client_Name                : j.jobClientName,
        Job_Description            : j.jobDescription1stLine,
        Job_Type_Id                : j.jobJobtypeId              || null,
        Case_Lead_Id               : j.jobCaseLeadId             || null,
        Rate_Type_Id               : j.jobRateTypeId             || null,
        Rate_Adjustment_Percentage : j.jobRateAdjPercentage      || null,
        Rate_Adjustment_Multiplier : j.jobRateAdjMultiplier      || null,
        Engagement_Phase_Id        : j.jobPhaseId                || null,
        Engagement_Status_Id       : j.jobStatus                 || null
    }));
    saveJSON('filtered_engagements.json', filteredEngagements);

    // ── ENGAGEMENT_STATUS ─────────────────────────────────────────────────────
    // Schema: Id (PK), Name (Text)
    // Derived from unique statuses found in Engagement data
    const filteredEngagementStatus = [
        ...new Map(
            rawEngagements
                .filter(j => j.jobStatus !== undefined && j.jobStatus !== null)
                .map(j => [j.jobStatus, {
                    Id   : j.jobStatus,
                    Name : j.jobStatusDescription || null
                }])
        ).values()
    ];
    saveJSON('filtered_engagement_status.json', filteredEngagementStatus);

    // ── JOB_TYPE ──────────────────────────────────────────────────────────────
    // Schema: Id (PK), Code (Text), Description (Text)
    // Fetched directly from /jobs.json?action=jobtypes — 91 real records
    const filteredJobTypes = rawJobTypes
        .filter(j => j.jobtypeCode && j.jobtypeCode.trim() !== '')
        .map(j => ({
            Id          : j.jobtypeCode,
            Code        : j.jobtypeCode,
            Description : j.jobtypeDescription || null
        }));
    saveJSON('filtered_job_types.json', filteredJobTypes);

    // ── PHASE ─────────────────────────────────────────────────────────────────
    // Schema: Id (PK), Number (Text), Phase_Type_Id (FK), Description (Text)
    const filteredPhases = rawPhases.map(p => ({
        Id            : p.phaseUuid,
        Number        : p.phasePhase,
        Phase_Type_Id : p.phaseTypeId    || null,   // FK → Phase_Type table
        Description   : p.phaseDescription
    }));
    saveJSON('filtered_phases.json', filteredPhases);

    // ── TIMESHEET ─────────────────────────────────────────────────────────────
    // Schema: Id, Job_Number, Job_Description, Phase_Id, Job_Phase,
    //         Phase_Description, Client_Code, Client_Name, Staff_Master_ID,
    //         Resource_Name, Date, Work_Done, Normal_Hours, Total_Hours,
    //         Staff_Grade_Id, Sales_Invoice_Number, Stage, Work_description
    const filteredTimesheets = rawTimesheets.map(t => ({
        Id                   : t.tsUuid,
        Job_Number           : t.tsJobAndPhase ? t.tsJobAndPhase.split('.')[0] : null,
        Job_Description      : t.tsJobDescription      || null,
        Phase_Id             : t.tsJobAndPhase         || null,    // Bridge key → Phase table
        Job_Phase            : t.tsJobAndPhase         || null,
        Phase_Description    : t.tsPhaseDescription    || null,
        Client_Code          : t.tsClientCode          || null,    // Bridge key → Client table
        Client_Name          : t.tsClientName          || null,
        Resource_Name        : t.tsResource            || null,
        Date                 : t.tsTimeDate            || null,
        Work_Done            : t.tsWorkDone            || null,
        Normal_Hours         : t.tsHoursNormal         || null,
        Total_Hours          : t.tsHoursTotal          || null,
        Staff_Grade_Id       : t.tsChargeCode          || null,    // Bridge key → Staff_Grade
        Sales_Invoice_Number : t.tsSalesInvNo          || null,
        Stage                : t.tsStageCode           || null,
        Work_description     : t.tsWorkDone            || null
    }));
    saveJSON('filtered_timesheets.json', filteredTimesheets);

    // ── RESOURCE_TEAM ─────────────────────────────────────────────────────────
    // Schema: Id (PK), Code (Text), Name (Text)
    const filteredTeams = rawTeams
        .filter(t => t.teamCode && t.teamCode.trim() !== '')
        .map(t => ({
            Id   : t.teamCode,           // No UUID returned — using teamCode as Id
            Code : t.teamCode,
            Name : t.teamDescription
        }));
    saveJSON('filtered_resource_teams.json', filteredTeams);

    // ── TASK ──────────────────────────────────────────────────────────────────
    // Schema: Id (PK), Subject (Text), Task_Type (Text)
    const filteredTasks = rawTasks
        .filter(t => t.tspTaskDesc)
        .map(t => ({
            Id        : t.tspUuid      || null,
            Subject   : t.tspTaskDesc  || null,
            Task_Type : t.tspTaskType  || null
        }));
    saveJSON('filtered_tasks.json', filteredTasks);

    // ── 4. SUMMARY ────────────────────────────────────────────────────────────
    console.log('\n=====================================================');
    console.log('   DONE ✅');
    console.log('=====================================================');
    console.log(`   Client             : ${filteredClients.length} records`);
    console.log(`   Engagement         : ${filteredEngagements.length} records`);
    console.log(`   Engagement_Status  : ${filteredEngagementStatus.length} records`);
    console.log(`   Job_Type           : ${filteredJobTypes.length} records (from real API)`);
    console.log(`   Phase              : ${filteredPhases.length} records`);
    console.log(`   Timesheet          : ${filteredTimesheets.length} records`);
    console.log(`   Resource_Team      : ${filteredTeams.length} records`);
    console.log(`   Task               : ${filteredTasks.length} records`);
    console.log('=====================================================');
    console.log('\n⚠️  Below entities need additional access/clarification:');
    console.log('   → Staff_Grade      : /jsonAPI/resources.json — Permission Denied');
    console.log('   → Staff_Master     : /jsonAPI/resources.json — Permission Denied');
    console.log('   → Staff_Availability: /jsonAPI/resources.json — Permission Denied');
    console.log('   → Currency         : No endpoint found — ask Synergist admin');
    console.log('   → Rate_Type        : No endpoint found — ask Synergist admin');
    console.log('   → Phase_Type       : Not returned in Phase API — needs investigation');
    console.log('   → Quote            : Requires Job Number per call — needs loop logic');
    console.log('   → Master_Timeline  : No endpoint found — manual entry likely');
    console.log('   → Engagement_Forecast: No clear endpoint — needs investigation');
    console.log('=====================================================\n');
}

run().catch(err => {
    console.error('\n❌ Error:', err.message);
    process.exit(1);
});
