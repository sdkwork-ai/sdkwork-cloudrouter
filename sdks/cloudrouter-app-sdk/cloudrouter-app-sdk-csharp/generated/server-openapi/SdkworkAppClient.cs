using System;
using SDKwork.Common.Core;
using SdkHttpClient = Sdkwork.CloudRouter.App.Http.HttpClient;
using Sdkwork.CloudRouter.App.Api;

namespace Sdkwork.CloudRouter.App
{
    public class SdkworkAppClient
    {
        private readonly SdkHttpClient _httpClient;

        public AiApi Ai { get; }
        public IamApi Iam { get; }
        public NotificationApi Notification { get; }
        public RuntimeApi Runtime { get; }
        public SystemApi System { get; }

        public SdkworkAppClient(string baseUrl)
        {
            _httpClient = new SdkHttpClient(baseUrl);
            Ai = new AiApi(_httpClient);
            Iam = new IamApi(_httpClient);
            Notification = new NotificationApi(_httpClient);
            Runtime = new RuntimeApi(_httpClient);
            System = new SystemApi(_httpClient);
        }

        public SdkworkAppClient(SdkConfig config)
        {
            _httpClient = new SdkHttpClient(config);
            Ai = new AiApi(_httpClient);
            Iam = new IamApi(_httpClient);
            Notification = new NotificationApi(_httpClient);
            Runtime = new RuntimeApi(_httpClient);
            System = new SystemApi(_httpClient);
        }
        public SdkworkAppClient SetAuthToken(string token)
        {
            _httpClient.SetAuthToken(token);
            return this;
        }

        public SdkworkAppClient SetAccessToken(string token)
        {
            _httpClient.SetAccessToken(token);
            return this;
        }

        public SdkworkAppClient SetHeader(string key, string value)
        {
            _httpClient.SetHeader(key, value);
            return this;
        }
    }
}
