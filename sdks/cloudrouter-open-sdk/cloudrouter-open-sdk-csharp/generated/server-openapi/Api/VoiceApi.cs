using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class VoiceApi
    {
        private readonly SdkHttpClient _client;

        public VoiceApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// Create an instant voice clone
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.ElevenLabsVoiceAddResponse?> CreateAddAsync(Sdkwork.CloudRouter.Open.Models.ElevenLabsVoiceAddRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.ElevenLabsVoiceAddResponse>(ApiPaths.AiPath("/voices/add"), body, null, null, "multipart/form-data");
        }



    }
}
