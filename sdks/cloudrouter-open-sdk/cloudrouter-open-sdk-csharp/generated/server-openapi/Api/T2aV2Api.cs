using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class T2aV2Api
    {
        private readonly SdkHttpClient _client;

        public T2aV2Api(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// MiniMax speech synthesis
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.MinimaxTextToSpeechResponse?> CreateT2aVAsync(Sdkwork.CloudRouter.Open.Models.MinimaxTextToSpeechRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.MinimaxTextToSpeechResponse>(ApiPaths.AiPath("/t2a_v2"), body, null, null, "application/json");
        }



    }
}
