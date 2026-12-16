using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupTag
    {
        public string ColorToken { get; set; }
        public string Id { get; set; }
        public string LabelI18n { get; set; }
        public int SortOrder { get; set; }
        public int Status { get; set; }
        public bool System { get; set; }
        public string TagCode { get; set; }
        public string UpdatedAt { get; set; }
        public string Uuid { get; set; }
        public string Version { get; set; }
    }
}
