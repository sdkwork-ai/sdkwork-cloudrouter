using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialUpstreamAccountGroupsInitialization
    {
        public List<OfficialUpstreamAccountGroupPlanItem> Created { get; set; }
        public int CreatedCount { get; set; }
        public bool DryRun { get; set; }
        public string Locale { get; set; }
        public List<OfficialUpstreamAccountGroupPlanItem> Planned { get; set; }
        public List<OfficialUpstreamAccountGroupPlanItem> Skipped { get; set; }
    }
}
