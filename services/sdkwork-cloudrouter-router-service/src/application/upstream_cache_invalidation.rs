use std::sync::Arc;

use crate::domain::DomainResult;
use crate::ports::{
    AdminGroupResourcePriceInput, AdminGroupResourcePriceItem, AdminUpstreamAccountCredentialItem,
    AdminUpstreamAccountCredentialSecretItem,
    AdminUpstreamAccountGroupItem,
    AdminUpstreamAccountGroupMemberInput, AdminUpstreamAccountGroupMemberItem,
    AdminUpstreamAccountGroupTagItem, AdminUpstreamAccountItem, AdminUpstreamFuture,
    AdminUpstreamListQuery, AdminUpstreamPage,
    AdminUpstreamRechargeBinding, AdminUpstreamResourceInput, AdminUpstreamResourceItem,
    AdminUpstreamStore, AdminUpstreamSubject, AdminUpstreamSupplierAuthMethodInput,
    AdminUpstreamSupplierAuthMethodItem, AdminUpstreamSupplierEndpointInput,
    AdminUpstreamSupplierEndpointItem, AdminUpstreamSupplierItem,
    AdminUpstreamSupplierInitialization,
    CreateAdminUpstreamAccountCredentialCommand, SaveAdminUpstreamAccountCommand,
    SaveAdminUpstreamAccountGroupCommand, SaveAdminUpstreamAccountGroupTagCommand,
    SaveAdminUpstreamSupplierCommand,
};

use super::ai_routing_cache_invalidation::AiRoutingCacheInvalidator;
use super::cache_runtime::RuntimeCacheManager;

#[derive(Clone)]
pub struct AiRoutingCacheInvalidatingAdminUpstreamStore {
    inner: Arc<dyn AdminUpstreamStore + Send + Sync>,
    invalidator: AiRoutingCacheInvalidator,
}

impl AiRoutingCacheInvalidatingAdminUpstreamStore {
    pub fn new(
        inner: Arc<dyn AdminUpstreamStore + Send + Sync>,
        manager: RuntimeCacheManager,
    ) -> Self {
        Self {
            inner,
            invalidator: AiRoutingCacheInvalidator::new(manager),
        }
    }

    async fn invalidate_after<T>(&self, value: T) -> DomainResult<T> {
        self.invalidator.invalidate_routing_facts().await?;
        Ok(value)
    }
}

impl AdminUpstreamStore for AiRoutingCacheInvalidatingAdminUpstreamStore {
    fn list_suppliers<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamSupplierItem>> {
        self.inner.list_suppliers(query)
    }

    fn get_supplier<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamSupplierItem>> {
        self.inner.get_supplier(subject, supplier_id)
    }

    fn save_supplier<'a>(
        &'a self,
        command: SaveAdminUpstreamSupplierCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamSupplierItem> {
        Box::pin(async move {
            let item = self.inner.save_supplier(command).await?;
            self.invalidate_after(item).await
        })
    }

    fn initialize_suppliers<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamSupplierInitialization> {
        Box::pin(async move {
            let result = self
                .inner
                .initialize_suppliers(subject, requested_at)
                .await?;
            // Initialization also repairs missing nested defaults (protocols and
            // the supplier's default auth method), so invalidate even when the
            // supplier row counts themselves are all "skipped".
            self.invalidate_after(result).await
        })
    }

    fn delete_supplier<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            let deleted = self
                .inner
                .delete_supplier(subject, supplier_id, expected_version, requested_at)
                .await?;
            if deleted {
                self.invalidate_after(deleted).await
            } else {
                Ok(false)
            }
        })
    }

    fn list_supplier_endpoints<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierEndpointItem>> {
        self.inner.list_supplier_endpoints(subject, supplier_id)
    }

    fn replace_supplier_endpoints<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamSupplierEndpointInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierEndpointItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .replace_supplier_endpoints(
                    subject,
                    supplier_id,
                    expected_version,
                    items,
                    requested_at,
                )
                .await?;
            self.invalidate_after(items).await
        })
    }

    fn list_supplier_auth_methods<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierAuthMethodItem>> {
        self.inner.list_supplier_auth_methods(subject, supplier_id)
    }

    fn replace_supplier_auth_methods<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamSupplierAuthMethodInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierAuthMethodItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .replace_supplier_auth_methods(
                    subject,
                    supplier_id,
                    expected_version,
                    items,
                    requested_at,
                )
                .await?;
            self.invalidate_after(items).await
        })
    }

    fn list_supplier_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        self.inner.list_supplier_resources(subject, supplier_id)
    }

    fn replace_supplier_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamResourceInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .replace_supplier_resources(
                    subject,
                    supplier_id,
                    expected_version,
                    items,
                    requested_at,
                )
                .await?;
            self.invalidate_after(items).await
        })
    }

    fn list_accounts<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountItem>> {
        self.inner.list_accounts(query)
    }

    fn list_account_codes_including_deleted<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
    ) -> AdminUpstreamFuture<'a, Vec<String>> {
        self.inner.list_account_codes_including_deleted(subject)
    }

    fn get_account<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountItem>> {
        self.inner.get_account(subject, account_id)
    }

    fn save_account<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountItem> {
        Box::pin(async move {
            let item = self.inner.save_account(command).await?;
            self.invalidate_after(item).await
        })
    }

    fn delete_account<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            let deleted = self
                .inner
                .delete_account(subject, account_id, expected_version, requested_at)
                .await?;
            if deleted {
                self.invalidate_after(deleted).await
            } else {
                Ok(false)
            }
        })
    }

    fn list_account_credentials<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountCredentialItem>> {
        self.inner.list_account_credentials(query, account_id)
    }

    /// 明文读取是纯读路径，不触碰路由缓存，直接透传。
    fn reveal_account_credential_secret<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        credential_id: i64,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialSecretItem> {
        self.inner
            .reveal_account_credential_secret(subject, account_id, credential_id)
    }

    /// 重激活会新增启用凭据，属于写路径，需要失效路由缓存。
    fn reactivate_account_credential<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        source_credential_id: i64,
        uuid: String,
        credential_name: String,
        priority: i32,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialItem> {
        Box::pin(async move {
            let item = self
                .inner
                .reactivate_account_credential(
                    subject,
                    account_id,
                    source_credential_id,
                    uuid,
                    credential_name,
                    priority,
                    requested_at,
                )
                .await?;
            self.invalidate_after(item).await
        })
    }

    fn create_account_credential<'a>(
        &'a self,
        command: CreateAdminUpstreamAccountCredentialCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialItem> {
        Box::pin(async move {
            let item = self.inner.create_account_credential(command).await?;
            self.invalidate_after(item).await
        })
    }

    fn deactivate_account_credential<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        credential_id: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            let deactivated = self
                .inner
                .deactivate_account_credential(subject, account_id, credential_id, requested_at)
                .await?;
            if deactivated {
                self.invalidate_after(deactivated).await
            } else {
                Ok(false)
            }
        })
    }

    fn list_account_groups<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountGroupItem>> {
        self.inner.list_account_groups(query)
    }

    fn list_account_group_codes_including_deleted<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
    ) -> AdminUpstreamFuture<'a, Vec<String>> {
        self.inner.list_account_group_codes_including_deleted(subject)
    }

    // The tag dictionary never takes part in routing decisions: a tag is a
    // display/filter label on the group row, not one of the snapshot inputs. So
    // these delegate without invalidating the pricing catalog — renaming a label
    // must not force a full snapshot reload.
    fn list_account_group_tags<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        include_disabled: bool,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupTagItem>> {
        self.inner.list_account_group_tags(subject, include_disabled)
    }

    fn save_account_group_tag<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountGroupTagCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountGroupTagItem> {
        self.inner.save_account_group_tag(command)
    }

    fn get_account_group_tag<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_tag_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountGroupTagItem>> {
        self.inner.get_account_group_tag(subject, account_group_tag_id)
    }

    fn delete_account_group_tag<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_tag_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        self.inner.delete_account_group_tag(
            subject,
            account_group_tag_id,
            expected_version,
            requested_at,
        )
    }

    fn get_account_group<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountGroupItem>> {
        self.inner.get_account_group(subject, account_group_id)
    }

    fn save_account_group<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountGroupCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountGroupItem> {
        Box::pin(async move {
            let item = self.inner.save_account_group(command).await?;
            self.invalidate_after(item).await
        })
    }

    fn initialize_official_account_groups<'a>(
        &'a self,
        commands: Vec<SaveAdminUpstreamAccountGroupCommand>,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .initialize_official_account_groups(commands)
                .await?;
            if items.is_empty() {
                Ok(items)
            } else {
                self.invalidate_after(items).await
            }
        })
    }

    fn delete_account_group<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            let deleted = self
                .inner
                .delete_account_group(subject, account_group_id, expected_version, requested_at)
                .await?;
            if deleted {
                self.invalidate_after(deleted).await
            } else {
                Ok(false)
            }
        })
    }

    fn list_account_group_members<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupMemberItem>> {
        self.inner
            .list_account_group_members(subject, account_group_id)
    }

    fn replace_account_group_members<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamAccountGroupMemberInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupMemberItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .replace_account_group_members(
                    subject,
                    account_group_id,
                    expected_version,
                    items,
                    requested_at,
                )
                .await?;
            self.invalidate_after(items).await
        })
    }

    fn list_account_group_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        self.inner
            .list_account_group_resources(subject, account_group_id)
    }

    fn replace_account_group_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamResourceInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .replace_account_group_resources(
                    subject,
                    account_group_id,
                    expected_version,
                    items,
                    requested_at,
                )
                .await?;
            self.invalidate_after(items).await
        })
    }

    /// Reading the group price layer never has to invalidate the routing
    /// snapshot; only a write does, because the resolver loads this layer with
    /// the rest of the pricing catalog.
    fn list_account_group_resource_prices<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminGroupResourcePriceItem>> {
        self.inner
            .list_account_group_resource_prices(subject, account_group_id)
    }

    fn replace_account_group_resource_prices<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        items: Vec<AdminGroupResourcePriceInput>,
    ) -> AdminUpstreamFuture<'a, Vec<AdminGroupResourcePriceItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .replace_account_group_resource_prices(
                    subject,
                    account_group_id,
                    expected_version,
                    items,
                )
                .await?;
            self.invalidator.invalidate_routing_facts().await?;
            Ok(items)
        })
    }

    fn list_account_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        self.inner.list_account_resources(subject, account_id)
    }

    fn replace_account_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamResourceInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        Box::pin(async move {
            let items = self
                .inner
                .replace_account_resources(
                    subject,
                    account_id,
                    expected_version,
                    items,
                    requested_at,
                )
                .await?;
            self.invalidate_after(items).await
        })
    }

    fn load_supplier_recharge_binding<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamRechargeBinding>> {
        self.inner
            .load_supplier_recharge_binding(subject, supplier_id)
    }

    fn record_supplier_account_balance<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        amount: String,
        currency_code: Option<String>,
        checked_at: String,
    ) -> AdminUpstreamFuture<'a, ()> {
        self.inner.record_supplier_account_balance(
            subject,
            account_id,
            amount,
            currency_code,
            checked_at,
        )
    }
}
