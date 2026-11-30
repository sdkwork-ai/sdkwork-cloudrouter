package api

import (
    "encoding/json"
    "fmt"
    "net/url"
    "strings"
    sdktypes "github.com/sdkwork/cloudrouter-backend-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-backend-sdk/http"
)

type AiApi struct {
    client *sdkhttp.Client
}

func NewAiApi(client *sdkhttp.Client) *AiApi {
    return &AiApi{client: client}
}

// List agent categories
func (a *AiApi) AgentCategoriesList() (sdktypes.AgentCategoriesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/agent_categories"), nil, nil)
    if err != nil {
        var zero sdktypes.AgentCategoriesListResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentCategoriesListResult](raw)
}

// Upsert agent category
func (a *AiApi) AgentCategoriesUpdate(categoryCode string) (sdktypes.AgentCategoriesUpdateResult, error) {
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/agent_categories/%s", SerializePathParameter(categoryCode, PathParameterSpec{Name: "categoryCode", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.AgentCategoriesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentCategoriesUpdateResult](raw)
}

// List managed agents
func (a *AiApi) AgentsList() (sdktypes.AgentsListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/agents"), nil, nil)
    if err != nil {
        var zero sdktypes.AgentsListResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentsListResult](raw)
}

// Create managed agent
func (a *AiApi) AgentsCreate() (sdktypes.AgentsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/agents"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.AgentsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentsCreateResult](raw)
}

// Retrieve managed agent
func (a *AiApi) AgentsRetrieve(agentId string) (sdktypes.AgentsRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/agents/%s", SerializePathParameter(agentId, PathParameterSpec{Name: "agentId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.AgentsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentsRetrieveResult](raw)
}

// Update managed agent
func (a *AiApi) AgentsUpdate(agentId string) (sdktypes.AgentsUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/agents/%s", SerializePathParameter(agentId, PathParameterSpec{Name: "agentId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.AgentsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentsUpdateResult](raw)
}

// Restore managed agent
func (a *AiApi) AgentsRestore(agentId string) (sdktypes.AgentsRestoreResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/ai/agents/%s/restore", SerializePathParameter(agentId, PathParameterSpec{Name: "agentId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.AgentsRestoreResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentsRestoreResult](raw)
}

// Update managed agent status
func (a *AiApi) AgentsStatusCreate(agentId string) (sdktypes.AgentsStatusCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/ai/agents/%s/status", SerializePathParameter(agentId, PathParameterSpec{Name: "agentId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.AgentsStatusCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.AgentsStatusCreateResult](raw)
}

// List collection categories
func (a *AiApi) CollectionCategoriesList(collectionKind *string, status *string, q *string, page *int, pageSize *int) (sdktypes.CollectionCategoriesListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "collection_kind", Value: func() interface{} { if collectionKind == nil { return nil }; return *collectionKind }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "status", Value: func() interface{} { if status == nil { return nil }; return *status }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/ai/collection_categories"), query), nil, nil)
    if err != nil {
        var zero sdktypes.CollectionCategoriesListResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionCategoriesListResult](raw)
}

// Create collection category
func (a *AiApi) CollectionCategoriesCreate(body sdktypes.AiCollectionCategoryCreateRequest) (sdktypes.CollectionCategoriesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/collection_categories"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.CollectionCategoriesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionCategoriesCreateResult](raw)
}

// Initialize collection categories
func (a *AiApi) CollectionCategoriesDefaultsCreate() (sdktypes.CollectionCategoriesDefaultsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/collection_categories/defaults"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.CollectionCategoriesDefaultsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionCategoriesDefaultsCreateResult](raw)
}

// Delete collection category
func (a *AiApi) CollectionCategoriesDelete(categoryId string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/collection_categories/%s", SerializePathParameter(categoryId, PathParameterSpec{Name: "categoryId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Update collection category
func (a *AiApi) CollectionCategoriesUpdate(categoryId string, body sdktypes.AiCollectionCategoryUpdateRequest) (sdktypes.CollectionCategoriesUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/collection_categories/%s", SerializePathParameter(categoryId, PathParameterSpec{Name: "categoryId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.CollectionCategoriesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionCategoriesUpdateResult](raw)
}

// List collections
func (a *AiApi) CollectionsList(collectionKind *string, categoryId *string, publishStatus *string, status *string, featured *bool, q *string, page *int, pageSize *int) (sdktypes.CollectionsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "collection_kind", Value: func() interface{} { if collectionKind == nil { return nil }; return *collectionKind }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "category_id", Value: func() interface{} { if categoryId == nil { return nil }; return *categoryId }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "publish_status", Value: func() interface{} { if publishStatus == nil { return nil }; return *publishStatus }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "status", Value: func() interface{} { if status == nil { return nil }; return *status }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "featured", Value: func() interface{} { if featured == nil { return nil }; return *featured }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/ai/collections"), query), nil, nil)
    if err != nil {
        var zero sdktypes.CollectionsListResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionsListResult](raw)
}

// Create collection
func (a *AiApi) CollectionsCreate(body sdktypes.AiCollectionCreateRequest) (sdktypes.CollectionsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/collections"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.CollectionsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionsCreateResult](raw)
}

// Delete collection
func (a *AiApi) CollectionsDelete(collectionId string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/collections/%s", SerializePathParameter(collectionId, PathParameterSpec{Name: "collectionId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Get collection
func (a *AiApi) CollectionsRetrieve(collectionId string) (sdktypes.CollectionsRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/collections/%s", SerializePathParameter(collectionId, PathParameterSpec{Name: "collectionId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.CollectionsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionsRetrieveResult](raw)
}

// Update collection
func (a *AiApi) CollectionsUpdate(collectionId string, body sdktypes.AiCollectionUpdateRequest) (sdktypes.CollectionsUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/collections/%s", SerializePathParameter(collectionId, PathParameterSpec{Name: "collectionId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.CollectionsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionsUpdateResult](raw)
}

// Replace collection items
func (a *AiApi) CollectionsItemsUpdate(collectionId string, body sdktypes.AiCollectionItemsReplaceRequest) (sdktypes.CollectionsItemsUpdateResult, error) {
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/collections/%s/items", SerializePathParameter(collectionId, PathParameterSpec{Name: "collectionId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.CollectionsItemsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionsItemsUpdateResult](raw)
}

// List collection releases
func (a *AiApi) CollectionsReleasesList(collectionId string, page *int, pageSize *int) (sdktypes.CollectionsReleasesListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath(fmt.Sprintf("/ai/collections/%s/releases", SerializePathParameter(collectionId, PathParameterSpec{Name: "collectionId", Style: "simple", Explode: false}))), query), nil, nil)
    if err != nil {
        var zero sdktypes.CollectionsReleasesListResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionsReleasesListResult](raw)
}

// Update collection status
func (a *AiApi) CollectionsStatusUpdate(collectionId string, body sdktypes.AiCollectionStatusUpdateRequest) (sdktypes.CollectionsStatusUpdateResult, error) {
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/collections/%s/status", SerializePathParameter(collectionId, PathParameterSpec{Name: "collectionId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.CollectionsStatusUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.CollectionsStatusUpdateResult](raw)
}

// List plugin categories
func (a *AiApi) PluginCategoriesList() (sdktypes.PluginCategoriesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/plugin_categories"), nil, nil)
    if err != nil {
        var zero sdktypes.PluginCategoriesListResult
        return zero, err
    }
    return decodeResult[sdktypes.PluginCategoriesListResult](raw)
}

// Upsert plugin category
func (a *AiApi) PluginCategoriesCreate() (sdktypes.PluginCategoriesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/plugin_categories"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.PluginCategoriesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.PluginCategoriesCreateResult](raw)
}

// List plugins
func (a *AiApi) PluginsList() (sdktypes.PluginsListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/plugins"), nil, nil)
    if err != nil {
        var zero sdktypes.PluginsListResult
        return zero, err
    }
    return decodeResult[sdktypes.PluginsListResult](raw)
}

// Create plugin
func (a *AiApi) PluginsCreate() (sdktypes.PluginsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/plugins"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.PluginsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.PluginsCreateResult](raw)
}

// Delete plugin
func (a *AiApi) PluginsDelete(pluginKey string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/plugins/%s", SerializePathParameter(pluginKey, PathParameterSpec{Name: "pluginKey", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Update plugin
func (a *AiApi) PluginsUpdate(pluginKey string) (sdktypes.PluginsUpdateResult, error) {
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/plugins/%s", SerializePathParameter(pluginKey, PathParameterSpec{Name: "pluginKey", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.PluginsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.PluginsUpdateResult](raw)
}

// List skill capabilities
func (a *AiApi) SkillCapabilitiesList() (sdktypes.SkillCapabilitiesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/skill_capabilities"), nil, nil)
    if err != nil {
        var zero sdktypes.SkillCapabilitiesListResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillCapabilitiesListResult](raw)
}

// Create skill capability
func (a *AiApi) SkillCapabilitiesCreate() (sdktypes.SkillCapabilitiesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/skill_capabilities"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.SkillCapabilitiesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillCapabilitiesCreateResult](raw)
}

// Update skill capability
func (a *AiApi) SkillCapabilitiesUpdate(capabilityId string) (sdktypes.SkillCapabilitiesUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/skill_capabilities/%s", SerializePathParameter(capabilityId, PathParameterSpec{Name: "capabilityId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.SkillCapabilitiesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillCapabilitiesUpdateResult](raw)
}

// List managed skill categories
func (a *AiApi) SkillsCategoriesList() (sdktypes.SkillsSkillCategoriesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/skill_categories"), nil, nil)
    if err != nil {
        var zero sdktypes.SkillsSkillCategoriesListResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillsSkillCategoriesListResult](raw)
}

// Create skill category
func (a *AiApi) SkillCategoriesCreate() (sdktypes.SkillCategoriesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/skill_categories"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.SkillCategoriesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillCategoriesCreateResult](raw)
}

// Update skill category
func (a *AiApi) SkillCategoriesUpdate(categoryId string) (sdktypes.SkillCategoriesUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/skill_categories/%s", SerializePathParameter(categoryId, PathParameterSpec{Name: "categoryId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.SkillCategoriesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillCategoriesUpdateResult](raw)
}

// List managed skill packages
func (a *AiApi) SkillsPackagesList() (sdktypes.SkillsSkillPackagesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/skill_packages"), nil, nil)
    if err != nil {
        var zero sdktypes.SkillsSkillPackagesListResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillsSkillPackagesListResult](raw)
}

// Create skill package
func (a *AiApi) SkillPackagesCreate() (sdktypes.SkillPackagesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/ai/skill_packages"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.SkillPackagesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillPackagesCreateResult](raw)
}

// Delete skill package
func (a *AiApi) SkillPackagesDelete(packageId string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/skill_packages/%s", SerializePathParameter(packageId, PathParameterSpec{Name: "packageId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Update skill package
func (a *AiApi) SkillPackagesUpdate(packageId string) (sdktypes.SkillPackagesUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/skill_packages/%s", SerializePathParameter(packageId, PathParameterSpec{Name: "packageId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.SkillPackagesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillPackagesUpdateResult](raw)
}

// List package artifacts
func (a *AiApi) SkillPackagesArtifactsList(packageId string) (sdktypes.SkillPackagesArtifactsListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/skill_packages/%s/artifacts", SerializePathParameter(packageId, PathParameterSpec{Name: "packageId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.SkillPackagesArtifactsListResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillPackagesArtifactsListResult](raw)
}

// Create skill artifact
func (a *AiApi) SkillPackagesArtifactsCreate(packageId string) (sdktypes.SkillPackagesArtifactsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/ai/skill_packages/%s/artifacts", SerializePathParameter(packageId, PathParameterSpec{Name: "packageId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.SkillPackagesArtifactsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.SkillPackagesArtifactsCreateResult](raw)
}

// List upstream account groups
func (a *AiApi) UpstreamAccountGroupsList(page *int, pageSize *int, q *string) (sdktypes.UpstreamAccountGroupsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/ai/upstream_account_groups"), query), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsListResult](raw)
}

// Create upstream account group
func (a *AiApi) UpstreamAccountGroupsCreate(body sdktypes.CreateUpstreamAccountGroupRequest, idempotencyKey string) (sdktypes.UpstreamAccountGroupsCreateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"Idempotency-Key": ParameterSpec{Value: idempotencyKey, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Post(BackendApiPath("/ai/upstream_account_groups"), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsCreateResult](raw)
}

// Delete upstream account group
func (a *AiApi) UpstreamAccountGroupsDelete(accountGroupId string, ifMatch string) (struct{}, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), nil, headers)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Get upstream account group
func (a *AiApi) UpstreamAccountGroupsRetrieve(accountGroupId string) (sdktypes.UpstreamAccountGroupsRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsRetrieveResult](raw)
}

// Update upstream account group
func (a *AiApi) UpstreamAccountGroupsUpdate(accountGroupId string, body sdktypes.UpdateUpstreamAccountGroupRequest, ifMatch string) (sdktypes.UpstreamAccountGroupsUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsUpdateResult](raw)
}

// List upstream account group members
func (a *AiApi) UpstreamAccountGroupsMembersList(accountGroupId string) (sdktypes.UpstreamAccountGroupsMembersListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s/members", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsMembersListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsMembersListResult](raw)
}

// Update upstream account group members
func (a *AiApi) UpstreamAccountGroupsMembersUpdate(accountGroupId string, body sdktypes.ReplaceUpstreamAccountGroupMembersRequest, ifMatch string) (sdktypes.UpstreamAccountGroupsMembersUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s/members", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsMembersUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsMembersUpdateResult](raw)
}

// List upstream account group prices
func (a *AiApi) UpstreamAccountGroupsPricesList(accountGroupId string) (sdktypes.UpstreamAccountGroupsPricesListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s/prices", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsPricesListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsPricesListResult](raw)
}

// Update upstream account group prices
func (a *AiApi) UpstreamAccountGroupsPricesUpdate(accountGroupId string, body sdktypes.ReplaceUpstreamAccountGroupResourcePricesRequest, ifMatch string) (sdktypes.UpstreamAccountGroupsPricesUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s/prices", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsPricesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsPricesUpdateResult](raw)
}

// List upstream account group resources
func (a *AiApi) UpstreamAccountGroupsResourcesList(accountGroupId string) (sdktypes.UpstreamAccountGroupsResourcesListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s/resources", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsResourcesListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsResourcesListResult](raw)
}

// Update upstream account group resources
func (a *AiApi) UpstreamAccountGroupsResourcesUpdate(accountGroupId string, body sdktypes.ReplaceUpstreamAccountGroupResourcesRequest, ifMatch string) (sdktypes.UpstreamAccountGroupsResourcesUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s/resources", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsResourcesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsResourcesUpdateResult](raw)
}

// Explain upstream account group route
func (a *AiApi) UpstreamAccountGroupsExplain(accountGroupId string, body sdktypes.ExplainUpstreamAccountGroupRouteRequest) (sdktypes.UpstreamAccountGroupsExplainResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/ai/upstream_account_groups/%s/route_explain", SerializePathParameter(accountGroupId, PathParameterSpec{Name: "accountGroupId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountGroupsExplainResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountGroupsExplainResult](raw)
}

// List upstream accounts
func (a *AiApi) UpstreamAccountsList(page *int, pageSize *int, q *string) (sdktypes.UpstreamAccountsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/ai/upstream_accounts"), query), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountsListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsListResult](raw)
}

// Create upstream account
func (a *AiApi) UpstreamAccountsCreate(body sdktypes.CreateUpstreamAccountRequest, idempotencyKey string) (sdktypes.UpstreamAccountsCreateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"Idempotency-Key": ParameterSpec{Value: idempotencyKey, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Post(BackendApiPath("/ai/upstream_accounts"), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsCreateResult](raw)
}

// Delete upstream account
func (a *AiApi) UpstreamAccountsDelete(accountId string, ifMatch string) (struct{}, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), nil, headers)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Get upstream account
func (a *AiApi) UpstreamAccountsRetrieve(accountId string) (sdktypes.UpstreamAccountsRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsRetrieveResult](raw)
}

// Update upstream account
func (a *AiApi) UpstreamAccountsUpdate(accountId string, body sdktypes.UpdateUpstreamAccountRequest, ifMatch string) (sdktypes.UpstreamAccountsUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsUpdateResult](raw)
}

// List upstream account credentials
func (a *AiApi) UpstreamAccountsCredentialsList(accountId string, page *int, pageSize *int, q *string) (sdktypes.UpstreamAccountsCredentialsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s/credentials", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), query), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountsCredentialsListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsCredentialsListResult](raw)
}

// Create upstream account credential
func (a *AiApi) UpstreamAccountsCredentialsCreate(accountId string, body sdktypes.CreateUpstreamAccountCredentialRequest, idempotencyKey string) (sdktypes.UpstreamAccountsCredentialsCreateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"Idempotency-Key": ParameterSpec{Value: idempotencyKey, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s/credentials", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountsCredentialsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsCredentialsCreateResult](raw)
}

// Delete upstream account credential
func (a *AiApi) UpstreamAccountsCredentialsDelete(accountId string, credentialId string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s/credentials/%s", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}), SerializePathParameter(credentialId, PathParameterSpec{Name: "credentialId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Reveal upstream account credential secret
func (a *AiApi) UpstreamAccountsCredentialsSecretsRetrieve(accountId string, credentialId string) (sdktypes.UpstreamAccountsCredentialsSecretsRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s/credentials/%s/secret", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}), SerializePathParameter(credentialId, PathParameterSpec{Name: "credentialId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountsCredentialsSecretsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsCredentialsSecretsRetrieveResult](raw)
}

// List upstream account resources
func (a *AiApi) UpstreamAccountsResourcesList(accountId string) (sdktypes.UpstreamAccountsResourcesListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s/resources", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamAccountsResourcesListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsResourcesListResult](raw)
}

// Update upstream account resources
func (a *AiApi) UpstreamAccountsResourcesUpdate(accountId string, body sdktypes.ReplaceUpstreamAccountResourcesRequest, ifMatch string) (sdktypes.UpstreamAccountsResourcesUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s/resources", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountsResourcesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsResourcesUpdateResult](raw)
}

// Verify upstream account
func (a *AiApi) UpstreamAccountsVerify(accountId string, body sdktypes.VerifyUpstreamAccountRequest) (sdktypes.UpstreamAccountsVerifyResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/ai/upstream_accounts/%s/verify", SerializePathParameter(accountId, PathParameterSpec{Name: "accountId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamAccountsVerifyResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamAccountsVerifyResult](raw)
}

// List upstream resource catalog
func (a *AiApi) UpstreamResourceCatalogRetrieve() (sdktypes.UpstreamResourceCatalogRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath("/ai/upstream_resource_catalog"), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamResourceCatalogRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamResourceCatalogRetrieveResult](raw)
}

// List upstream suppliers
func (a *AiApi) UpstreamSuppliersList(page *int, pageSize *int, q *string) (sdktypes.UpstreamSuppliersListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/ai/upstream_suppliers"), query), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamSuppliersListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersListResult](raw)
}

// Create upstream supplier
func (a *AiApi) UpstreamSuppliersCreate(body sdktypes.CreateUpstreamSupplierRequest, idempotencyKey string) (sdktypes.UpstreamSuppliersCreateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"Idempotency-Key": ParameterSpec{Value: idempotencyKey, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Post(BackendApiPath("/ai/upstream_suppliers"), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamSuppliersCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersCreateResult](raw)
}

// Delete upstream supplier
func (a *AiApi) UpstreamSuppliersDelete(supplierId string, ifMatch string) (struct{}, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), nil, headers)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Get upstream supplier
func (a *AiApi) UpstreamSuppliersRetrieve(supplierId string) (sdktypes.UpstreamSuppliersRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamSuppliersRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersRetrieveResult](raw)
}

// Update upstream supplier
func (a *AiApi) UpstreamSuppliersUpdate(supplierId string, body sdktypes.UpdateUpstreamSupplierRequest, ifMatch string) (sdktypes.UpstreamSuppliersUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamSuppliersUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersUpdateResult](raw)
}

// List upstream supplier auth methods
func (a *AiApi) UpstreamSuppliersAuthMethodsList(supplierId string) (sdktypes.UpstreamSuppliersAuthMethodsListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/auth_methods", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamSuppliersAuthMethodsListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersAuthMethodsListResult](raw)
}

// Update upstream supplier auth methods
func (a *AiApi) UpstreamSuppliersAuthMethodsUpdate(supplierId string, body sdktypes.ReplaceUpstreamSupplierAuthMethodsRequest, ifMatch string) (sdktypes.UpstreamSuppliersAuthMethodsUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/auth_methods", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamSuppliersAuthMethodsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersAuthMethodsUpdateResult](raw)
}

// List upstream supplier endpoints
func (a *AiApi) UpstreamSuppliersEndpointsList(supplierId string) (sdktypes.UpstreamSuppliersEndpointsListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/endpoints", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamSuppliersEndpointsListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersEndpointsListResult](raw)
}

// Update upstream supplier endpoints
func (a *AiApi) UpstreamSuppliersEndpointsUpdate(supplierId string, body sdktypes.ReplaceUpstreamSupplierEndpointsRequest, ifMatch string) (sdktypes.UpstreamSuppliersEndpointsUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/endpoints", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamSuppliersEndpointsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersEndpointsUpdateResult](raw)
}

// Get upstream supplier recharge
func (a *AiApi) UpstreamSuppliersRechargeRetrieve(supplierId string) (sdktypes.UpstreamSuppliersRechargeRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/recharge", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamSuppliersRechargeRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersRechargeRetrieveResult](raw)
}

// Create upstream supplier recharge order
func (a *AiApi) UpstreamSuppliersRechargeOrdersCreate(supplierId string, body sdktypes.CreateUpstreamSupplierRechargeOrderRequest, idempotencyKey string) (sdktypes.UpstreamSuppliersRechargeOrdersCreateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"Idempotency-Key": ParameterSpec{Value: idempotencyKey, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/recharge/orders", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamSuppliersRechargeOrdersCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersRechargeOrdersCreateResult](raw)
}

// Get upstream supplier recharge order
func (a *AiApi) UpstreamSuppliersRechargeOrdersRetrieve(supplierId string, orderId string) (sdktypes.UpstreamSuppliersRechargeOrdersRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/recharge/orders/%s", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}), SerializePathParameter(orderId, PathParameterSpec{Name: "orderId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamSuppliersRechargeOrdersRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersRechargeOrdersRetrieveResult](raw)
}

// List upstream supplier resources
func (a *AiApi) UpstreamSuppliersResourcesList(supplierId string) (sdktypes.UpstreamSuppliersResourcesListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/resources", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.UpstreamSuppliersResourcesListResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersResourcesListResult](raw)
}

// Update upstream supplier resources
func (a *AiApi) UpstreamSuppliersResourcesUpdate(supplierId string, body sdktypes.ReplaceUpstreamSupplierResourcesRequest, ifMatch string) (sdktypes.UpstreamSuppliersResourcesUpdateResult, error) {
    headers := BuildRequestHeaders(
        map[string]ParameterSpec{"If-Match": ParameterSpec{Value: ifMatch, Style: "simple", Explode: false},},
        map[string]ParameterSpec{},
    )
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/ai/upstream_suppliers/%s/resources", SerializePathParameter(supplierId, PathParameterSpec{Name: "supplierId", Style: "simple", Explode: false}))), body, nil, headers, "application/json")
    if err != nil {
        var zero sdktypes.UpstreamSuppliersResourcesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.UpstreamSuppliersResourcesUpdateResult](raw)
}

type PathParameterSpec struct {
    Name    string
    Style   string
    Explode bool
}

func SerializePathParameter(value interface{}, spec PathParameterSpec) string {
    if value == nil {
        return ""
    }
    style := spec.Style
    if style == "" {
        style = "simple"
    }

    switch typed := value.(type) {
    case []string:
        return SerializePathArray(spec.Name, stringSliceToInterface(typed), style, spec.Explode)
    case []int:
        return SerializePathArray(spec.Name, intSliceToInterface(typed), style, spec.Explode)
    case []interface{}:
        return SerializePathArray(spec.Name, typed, style, spec.Explode)
    case map[string]string:
        return SerializePathObject(spec.Name, stringMapToInterface(typed), style, spec.Explode)
    case map[string]int:
        return SerializePathObject(spec.Name, intMapToInterface(typed), style, spec.Explode)
    case map[string]interface{}:
        return SerializePathObject(spec.Name, typed, style, spec.Explode)
    default:
        return PathPrefix(spec.Name, style) + url.PathEscape(fmt.Sprint(value))
    }
}

func SerializePathArray(name string, values []interface{}, style string, explode bool) string {
    serialized := make([]string, 0, len(values))
    for _, item := range values {
        if item != nil {
            serialized = append(serialized, url.PathEscape(fmt.Sprint(item)))
        }
    }
    if len(serialized) == 0 {
        return PathPrefix(name, style)
    }
    if style == "matrix" {
        if explode {
            parts := make([]string, 0, len(serialized))
            for _, item := range serialized {
                parts = append(parts, ";"+name+"="+item)
            }
            return strings.Join(parts, "")
        }
        return ";" + name + "=" + strings.Join(serialized, ",")
    }
    separator := ","
    if explode {
        separator = "."
    }
    return PathPrefix(name, style) + strings.Join(serialized, separator)
}

func SerializePathObject(name string, values map[string]interface{}, style string, explode bool) string {
    entries := make([]string, 0, len(values)*2)
    exploded := make([]string, 0, len(values))
    for key, value := range values {
        if value == nil {
            continue
        }
        escapedKey := url.PathEscape(key)
        escapedValue := url.PathEscape(fmt.Sprint(value))
        if explode {
            if style == "matrix" {
                exploded = append(exploded, ";"+escapedKey+"="+escapedValue)
            } else {
                exploded = append(exploded, escapedKey+"="+escapedValue)
            }
        } else {
            entries = append(entries, escapedKey, escapedValue)
        }
    }
    if style == "matrix" {
        if explode {
            return strings.Join(exploded, "")
        }
        return ";" + name + "=" + strings.Join(entries, ",")
    }
    if explode {
        separator := ","
        if style == "label" {
            separator = "."
        }
        return PathPrefix(name, style) + strings.Join(exploded, separator)
    }
    return PathPrefix(name, style) + strings.Join(entries, ",")
}

func PathPrefix(name string, style string) string {
    if style == "label" {
        return "."
    }
    if style == "matrix" {
        return ";" + name
    }
    return ""
}
type QueryParameterSpec struct {
    Name          string
    Value         interface{}
    Style         string
    Explode       bool
    AllowReserved bool
    ContentType   string
}

func BuildQueryString(parameters []QueryParameterSpec) string {
    pairs := make([]string, 0)
    for _, parameter := range parameters {
        AppendSerializedParameter(&pairs, parameter)
    }
    return strings.Join(pairs, "&")
}

func AppendSerializedParameter(pairs *[]string, parameter QueryParameterSpec) {
    if parameter.Value == nil {
        return
    }

    if parameter.ContentType != "" {
        encoded, _ := json.Marshal(parameter.Value)
        *pairs = append(*pairs, url.QueryEscape(parameter.Name)+"="+EncodeQueryValue(string(encoded), parameter.AllowReserved))
        return
    }

    style := parameter.Style
    if style == "" {
        style = "form"
    }

    switch value := parameter.Value.(type) {
    case []string:
        AppendArrayParameter(pairs, parameter.Name, stringSliceToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case []int:
        AppendArrayParameter(pairs, parameter.Name, intSliceToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case []interface{}:
        AppendArrayParameter(pairs, parameter.Name, value, style, parameter.Explode, parameter.AllowReserved)
    case map[string]int:
        AppendObjectParameter(pairs, parameter.Name, intMapToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case map[string]string:
        AppendObjectParameter(pairs, parameter.Name, stringMapToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case map[string]interface{}:
        if style == "deepObject" {
            AppendDeepObjectParameter(pairs, parameter.Name, value, parameter.AllowReserved)
        } else {
            AppendObjectParameter(pairs, parameter.Name, value, style, parameter.Explode, parameter.AllowReserved)
        }
    default:
        *pairs = append(*pairs, url.QueryEscape(parameter.Name)+"="+EncodeQueryValue(fmt.Sprint(value), parameter.AllowReserved))
    }
}

func AppendArrayParameter(pairs *[]string, name string, value []interface{}, style string, explode bool, allowReserved bool) {
    values := make([]string, 0, len(value))
    for _, item := range value {
        if item != nil {
            values = append(values, fmt.Sprint(item))
        }
    }
    if len(values) == 0 {
        return
    }
    if style == "form" && explode {
        for _, item := range values {
            *pairs = append(*pairs, url.QueryEscape(name)+"="+EncodeQueryValue(item, allowReserved))
        }
        return
    }
    *pairs = append(*pairs, url.QueryEscape(name)+"="+EncodeQueryValue(strings.Join(values, ","), allowReserved))
}

func AppendObjectParameter(pairs *[]string, name string, value map[string]interface{}, style string, explode bool, allowReserved bool) {
    entries := make([]string, 0, len(value)*2)
    for key, item := range value {
        if item == nil {
            continue
        }
        if style == "form" && explode {
            *pairs = append(*pairs, url.QueryEscape(key)+"="+EncodeQueryValue(fmt.Sprint(item), allowReserved))
            continue
        }
        entries = append(entries, key, fmt.Sprint(item))
    }
    if len(entries) == 0 {
        return
    }
    if !(style == "form" && explode) {
        *pairs = append(*pairs, url.QueryEscape(name)+"="+EncodeQueryValue(strings.Join(entries, ","), allowReserved))
    }
}

func AppendDeepObjectParameter(pairs *[]string, name string, value map[string]interface{}, allowReserved bool) {
    for key, item := range value {
        if item == nil {
            continue
        }
        *pairs = append(*pairs, url.QueryEscape(fmt.Sprintf("%s[%s]", name, key))+"="+EncodeQueryValue(fmt.Sprint(item), allowReserved))
    }
}

func EncodeQueryValue(value string, allowReserved bool) string {
    encoded := url.QueryEscape(value)
    if !allowReserved {
        return encoded
    }
    replacements := map[string]string{
        "%3A": ":", "%2F": "/", "%3F": "?", "%23": "#",
        "%5B": "[", "%5D": "]", "%40": "@", "%21": "!",
        "%24": "$", "%26": "&", "%27": "'", "%28": "(",
        "%29": ")", "%2A": "*", "%2B": "+", "%2C": ",",
        "%3B": ";", "%3D": "=",
    }
    for escaped, reserved := range replacements {
        encoded = strings.ReplaceAll(encoded, escaped, reserved)
    }
    return encoded
}


type ParameterSpec struct {
    Value       interface{}
    Style       string
    Explode     bool
    ContentType string
}

func BuildRequestHeaders(headers map[string]ParameterSpec, cookies map[string]ParameterSpec) map[string]string {
    requestHeaders := map[string]string{}
    for name, parameter := range headers {
        if serialized, ok := SerializeParameterValue(parameter); ok {
            requestHeaders[name] = serialized
        }
    }

    if cookieHeader := BuildCookieHeader(cookies); cookieHeader != "" {
        if existing, ok := requestHeaders["Cookie"]; ok && existing != "" {
            requestHeaders["Cookie"] = existing + "; " + cookieHeader
        } else {
            requestHeaders["Cookie"] = cookieHeader
        }
    }

    if len(requestHeaders) == 0 {
        return nil
    }
    return requestHeaders
}

func BuildCookieHeader(cookies map[string]ParameterSpec) string {
    pairs := make([]string, 0, len(cookies))
    for name, parameter := range cookies {
        if serialized, ok := SerializeParameterValue(parameter); ok {
            pairs = append(pairs, url.QueryEscape(name)+"="+url.QueryEscape(serialized))
        }
    }
    return strings.Join(pairs, "; ")
}

func SerializeParameterValue(parameter ParameterSpec) (string, bool) {
    value := parameter.Value
    if value == nil {
        return "", false
    }
    if parameter.ContentType != "" {
        encoded, _ := json.Marshal(value)
        return string(encoded), true
    }
    switch typed := value.(type) {
    case string:
        return typed, true
    case fmt.Stringer:
        return typed.String(), true
    case []string:
        return strings.Join(typed, ","), true
    case []int:
        values := make([]string, 0, len(typed))
        for _, item := range typed {
            values = append(values, fmt.Sprint(item))
        }
        return strings.Join(values, ","), true
    case map[string]string:
        return SerializeHeaderObject(stringMapToInterface(typed), parameter.Explode), true
    case map[string]int:
        return SerializeHeaderObject(intMapToInterface(typed), parameter.Explode), true
    case map[string]interface{}:
        return SerializeHeaderObject(typed, parameter.Explode), true
    default:
        return fmt.Sprint(value), true
    }
}

func SerializeHeaderObject(values map[string]interface{}, explode bool) string {
    serialized := make([]string, 0, len(values)*2)
    for key, value := range values {
        if value == nil {
            continue
        }
        if explode {
            serialized = append(serialized, key+"="+fmt.Sprint(value))
        } else {
            serialized = append(serialized, key, fmt.Sprint(value))
        }
    }
    return strings.Join(serialized, ",")
}
func stringSliceToInterface(values []string) []interface{} {
    result := make([]interface{}, 0, len(values))
    for _, value := range values {
        result = append(result, value)
    }
    return result
}

func intSliceToInterface(values []int) []interface{} {
    result := make([]interface{}, 0, len(values))
    for _, value := range values {
        result = append(result, value)
    }
    return result
}

func stringMapToInterface(values map[string]string) map[string]interface{} {
    result := make(map[string]interface{}, len(values))
    for key, value := range values {
        result[key] = value
    }
    return result
}

func intMapToInterface(values map[string]int) map[string]interface{} {
    result := make(map[string]interface{}, len(values))
    for key, value := range values {
        result[key] = value
    }
    return result
}
