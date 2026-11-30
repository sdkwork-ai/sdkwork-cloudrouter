package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-backend-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-backend-sdk/http"
)

type MemoryApi struct {
    client *sdkhttp.Client
}

func NewMemoryApi(client *sdkhttp.Client) *MemoryApi {
    return &MemoryApi{client: client}
}

// List memory records
func (a *MemoryApi) MemoriesList() (sdktypes.MemoriesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/memory/memories"), nil, nil)
    if err != nil {
        var zero sdktypes.MemoriesListResult
        return zero, err
    }
    return decodeResult[sdktypes.MemoriesListResult](raw)
}

// List memory categories
func (a *MemoryApi) SpacesList() (sdktypes.SpacesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/memory/spaces"), nil, nil)
    if err != nil {
        var zero sdktypes.SpacesListResult
        return zero, err
    }
    return decodeResult[sdktypes.SpacesListResult](raw)
}
