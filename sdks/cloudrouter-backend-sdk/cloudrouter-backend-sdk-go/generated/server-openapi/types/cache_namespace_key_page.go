package types

// CacheNamespaceKeyPage contract.
type CacheNamespaceKeyPage struct {
	InstanceName string `json:"instanceName"`
	Items []map[string]JsonValue `json:"items"`
	Namespace string `json:"namespace"`
	PageInfo PageInfo `json:"pageInfo"`
	ReturnedItems string `json:"returnedItems"`
	ScanComplete bool `json:"scanComplete"`
	ScannedItems string `json:"scannedItems"`
}
