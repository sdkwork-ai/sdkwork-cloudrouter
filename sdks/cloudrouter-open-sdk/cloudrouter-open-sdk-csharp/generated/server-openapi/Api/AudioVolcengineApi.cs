using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class AudioVolcengineApi
    {
        private readonly SdkHttpClient _client;

        public AudioVolcengineApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// Volcengine create speech
        /// </summary>
        public async Task<string?> CreateSpeechAsync(Sdkwork.CloudRouter.Open.Models.OpenAiSpeechCreateRequest body)
        {
            return await _client.PostAsync<string>("/api/v3/audio/speech", body, null, null, "application/json");
        }



    }
}
