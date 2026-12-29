/* Live site: logins, registrations and the activity log are kept in the database, reached through /api. No secrets belong in this file. */
DATA.access = { required: true, server: true, days: [7, 14, 30, 90] };
/* The Plan My Stay code opens an illustrated plan on the guest's phone */
DATA.phonePage = new URL("plan.html", location.href).href.split("#")[0];
