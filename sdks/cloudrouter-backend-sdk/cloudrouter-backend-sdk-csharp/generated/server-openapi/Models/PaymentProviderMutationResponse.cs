using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class PaymentProviderMutationResponse
    {
        public Dictionary<string, string> Provider { get; set; }
    }
}
