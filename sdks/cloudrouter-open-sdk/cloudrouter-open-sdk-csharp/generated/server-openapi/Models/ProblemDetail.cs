using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class ProblemDetail
    {
        public int Code { get; set; }
        public string Detail { get; set; }
        public string? I18nKey { get; set; }
        public int Status { get; set; }
        public string Title { get; set; }
        public string TraceId { get; set; }
    }
}
