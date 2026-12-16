using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class OfficialPricingFormulaTerm
    {
        public string Coefficient { get; set; }
        public string DimensionCode { get; set; }
        public string TermCode { get; set; }
    }
}
