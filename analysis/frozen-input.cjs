"use strict";
// Keep the model runner and both review paths bound to the same input.
module.exports=function frozenInput(plan,evidence_sha256){
 return {question:plan.question,context:plan.context,product:plan.product,version:plan.version,evidence_sha256,
  ...(plan.version_context?{version_context:plan.version_context,source_applicability:plan.source_applicability}:{})};
};
