using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class InitializeDefaultUpstreamAccountsResponse
    {
        public DefaultUpstreamAccountsInitialization Item { get; set; }
    }
}
