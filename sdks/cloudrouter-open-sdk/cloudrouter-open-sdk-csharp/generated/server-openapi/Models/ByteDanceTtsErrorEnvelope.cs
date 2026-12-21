using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class ByteDanceTtsErrorEnvelope
    {
        public int? Code { get; set; }
        public string? Message { get; set; }
        public string? Reqid { get; set; }
    }
}
