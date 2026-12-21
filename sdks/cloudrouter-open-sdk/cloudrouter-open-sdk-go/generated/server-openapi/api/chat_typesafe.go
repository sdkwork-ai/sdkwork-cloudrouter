package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ChatTypesafeApi struct {
    client *sdkhttp.Client
}

func NewChatTypesafeApi(client *sdkhttp.Client) *ChatTypesafeApi {
    return &ChatTypesafeApi{client: client}
}

// TypeSafe AI System One decision
func (a *ChatTypesafeApi) CreateV1Systemone(body sdktypes.TypeSafeSystemOneRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", "/typesafe/v1/systemone", body, nil, nil, "application/json", false, false)
}
