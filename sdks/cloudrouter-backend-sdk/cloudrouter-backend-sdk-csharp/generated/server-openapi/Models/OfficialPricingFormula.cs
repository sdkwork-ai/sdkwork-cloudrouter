using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingFormula
    {
        public string ConstantUnits { get; set; }
        public string FormulaCode { get; set; }
        public string FormulaVersion { get; set; }
        public string? MaximumUnits { get; set; }
        public string? MinimumUnits { get; set; }
        public string QuantityCoefficient { get; set; }
        public List<OfficialPricingFormulaTerm> Terms { get; set; }
    }
}
