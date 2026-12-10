"use strict";
/* Node wrapper around the browser-shared read-only r62 case-register adapter. */
const Intake=require("../classroom/guidance-intake.js");
module.exports={
 adaptCSV:Intake.adaptZebraCaseRegisterCSV,
 toGuidanceDraft:Intake.toZebraCaseGuidanceDraft,
 COLUMNS:Intake.ZEBRA_CASE_COLUMNS
};
