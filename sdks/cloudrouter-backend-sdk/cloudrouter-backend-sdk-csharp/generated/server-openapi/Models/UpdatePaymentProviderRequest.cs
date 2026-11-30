using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpdatePaymentProviderRequest
    {
        public string? DisplayName { get; set; }
        public Dictionary<string, string>? DisplayNameI18n { get; set; }
        public string Reason { get; set; }
        public string? SortOrder { get; set; }
        public string? Status { get; set; }
    }
}
