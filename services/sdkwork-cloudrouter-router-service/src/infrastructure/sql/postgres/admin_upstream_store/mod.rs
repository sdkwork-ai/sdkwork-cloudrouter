mod account;
mod account_group;
mod account_group_member;
mod account_group_price;
mod account_group_resource;
mod account_group_tag;
mod account_resource;
mod model_access;
mod recharge;
mod shared;
mod supplier;
mod supplier_auth;
mod supplier_endpoint;
mod supplier_resource;
mod verifier;

use std::sync::Arc;

use sqlx::PgPool;

use crate::application::UpstreamCredentialSecretCodec;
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

pub use verifier::PostgresAdminUpstreamAccountVerifier;

#[derive(Clone)]
pub struct PostgresAdminUpstreamStore {
    pool: PgPool,
    secret_codec: Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
}

impl std::fmt::Debug for PostgresAdminUpstreamStore {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("PostgresAdminUpstreamStore")
            .field("pool", &self.pool)
            .field("secret_codec", &"[configured]")
            .finish()
    }
}

impl PostgresAdminUpstreamStore {
    pub fn new(
        pool: PgPool,
        secret_codec: Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
    ) -> Self {
        Self { pool, secret_codec }
    }
}

impl AdminUpstreamStore for PostgresAdminUpstreamStore {
    fn list_suppliers<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamSupplierItem>> {
        Box::pin(async move { supplier::list(&self.pool, query).await })
    }

    fn get_supplier<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamSupplierItem>> {
        Box::pin(async move { supplier::get(&self.pool, subject, supplier_id).await })
    }

    fn save_supplier<'a>(
        &'a self,
        command: SaveAdminUpstreamSupplierCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamSupplierItem> {
        Box::pin(async move { supplier::save(&self.pool, command).await })
    }

    fn initialize_suppliers<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamSupplierInitialization> {
        Box::pin(async move { supplier::initialize(&self.pool, subject, requested_at).await })
    }

    fn delete_supplier<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            supplier::delete(
                &self.pool,
                subject,
                supplier_id,
                expected_version,
                requested_at,
            )
            .await
        })
    }

    fn list_supplier_endpoints<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierEndpointItem>> {
        Box::pin(async move { supplier_endpoint::list(&self.pool, subject, supplier_id).await })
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
            supplier_endpoint::replace(
                &self.pool,
                subject,
                supplier_id,
                expected_version,
                items,
                requested_at,
            )
            .await
        })
    }

    fn list_supplier_auth_methods<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierAuthMethodItem>> {
        Box::pin(async move { supplier_auth::list(&self.pool, subject, supplier_id).await })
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
            supplier_auth::replace(
                &self.pool,
                subject,
                supplier_id,
                expected_version,
                items,
                requested_at,
            )
            .await
        })
    }

    fn list_supplier_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        Box::pin(async move { supplier_resource::list(&self.pool, subject, supplier_id).await })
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
            supplier_resource::replace(
                &self.pool,
                subject,
                supplier_id,
                expected_version,
                items,
                requested_at,
            )
            .await
        })
    }

    fn list_accounts<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountItem>> {
        Box::pin(async move { account::list(&self.pool, query).await })
    }

    fn list_account_codes_including_deleted<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
    ) -> AdminUpstreamFuture<'a, Vec<String>> {
        Box::pin(async move { account::list_codes_including_deleted(&self.pool, subject).await })
    }

    fn get_account<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountItem>> {
        Box::pin(async move { account::get(&self.pool, subject, account_id).await })
    }

    fn save_account<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountItem> {
        Box::pin(
            async move { account::save(&self.pool, self.secret_codec.as_ref(), command).await },
        )
    }

    fn delete_account<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            account::delete(
                &self.pool,
                subject,
                account_id,
                expected_version,
                requested_at,
            )
            .await
        })
    }

    fn list_account_credentials<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountCredentialItem>> {
        Box::pin(async move { account::list_credentials(&self.pool, query, account_id).await })
    }

    fn reveal_account_credential_secret<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        credential_id: i64,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialSecretItem> {
        Box::pin(async move {
            account::reveal_credential_secret(
                &self.pool,
                self.secret_codec.as_ref(),
                subject,
                account_id,
                credential_id,
            )
            .await
        })
    }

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
            account::reactivate_credential(
                &self.pool,
                self.secret_codec.as_ref(),
                subject,
                account_id,
                source_credential_id,
                uuid,
                credential_name,
                priority,
                requested_at,
            )
            .await
        })
    }

    fn create_account_credential<'a>(
        &'a self,
        command: CreateAdminUpstreamAccountCredentialCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialItem> {
        Box::pin(async move {
            account::create_credential(&self.pool, self.secret_codec.as_ref(), command).await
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
            account::deactivate_credential(
                &self.pool,
                subject,
                account_id,
                credential_id,
                requested_at,
            )
            .await
        })
    }

    fn list_account_groups<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountGroupItem>> {
        Box::pin(async move { account_group::list(&self.pool, query).await })
    }

    fn list_account_group_codes_including_deleted<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
    ) -> AdminUpstreamFuture<'a, Vec<String>> {
        Box::pin(async move {
            account_group::list_codes_including_deleted(&self.pool, subject).await
        })
    }

    fn list_account_group_tags<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        include_disabled: bool,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupTagItem>> {
        Box::pin(async move {
            account_group_tag::list(&self.pool, subject, include_disabled).await
        })
    }

    fn save_account_group_tag<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountGroupTagCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountGroupTagItem> {
        Box::pin(async move { account_group_tag::save(&self.pool, command).await })
    }

    fn get_account_group_tag<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_tag_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountGroupTagItem>> {
        Box::pin(async move {
            account_group_tag::get(&self.pool, subject, account_group_tag_id).await
        })
    }

    fn delete_account_group_tag<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_tag_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            account_group_tag::delete(
                &self.pool,
                subject,
                account_group_tag_id,
                expected_version,
                requested_at,
            )
            .await
        })
    }

    fn get_account_group<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountGroupItem>> {
        Box::pin(async move { account_group::get(&self.pool, subject, account_group_id).await })
    }

    fn save_account_group<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountGroupCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountGroupItem> {
        Box::pin(async move { account_group::save(&self.pool, command).await })
    }

    fn initialize_official_account_groups<'a>(
        &'a self,
        commands: Vec<SaveAdminUpstreamAccountGroupCommand>,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupItem>> {
        Box::pin(async move { account_group::initialize_batch(&self.pool, commands).await })
    }

    fn delete_account_group<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool> {
        Box::pin(async move {
            account_group::delete(
                &self.pool,
                subject,
                account_group_id,
                expected_version,
                requested_at,
            )
            .await
        })
    }

    fn list_account_group_members<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupMemberItem>> {
        Box::pin(
            async move { account_group_member::list(&self.pool, subject, account_group_id).await },
        )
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
            account_group_member::replace(
                &self.pool,
                subject,
                account_group_id,
                expected_version,
                items,
                requested_at,
            )
            .await
        })
    }

    fn list_account_group_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        Box::pin(async move {
            account_group_resource::list(&self.pool, subject, account_group_id).await
        })
    }

    fn list_account_group_resource_prices<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminGroupResourcePriceItem>> {
        Box::pin(
            async move { account_group_price::list(&self.pool, subject, account_group_id).await },
        )
    }

    fn replace_account_group_resource_prices<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        items: Vec<AdminGroupResourcePriceInput>,
    ) -> AdminUpstreamFuture<'a, Vec<AdminGroupResourcePriceItem>> {
        Box::pin(async move {
            account_group_price::replace(
                &self.pool,
                subject,
                account_group_id,
                expected_version,
                items,
            )
            .await
        })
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
            account_group_resource::replace(
                &self.pool,
                subject,
                account_group_id,
                expected_version,
                items,
                requested_at,
            )
            .await
        })
    }

    fn list_account_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>> {
        Box::pin(async move { account_resource::list(&self.pool, subject, account_id).await })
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
            account_resource::replace(
                &self.pool,
                subject,
                account_id,
                expected_version,
                items,
                requested_at,
            )
            .await
        })
    }

    fn load_supplier_recharge_binding<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamRechargeBinding>> {
        Box::pin(async move {
            recharge::load_binding(&self.pool, self.secret_codec.as_ref(), subject, supplier_id)
                .await
        })
    }

    fn record_supplier_account_balance<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        amount: String,
        currency_code: Option<String>,
        checked_at: String,
    ) -> AdminUpstreamFuture<'a, ()> {
        Box::pin(async move {
            recharge::record_balance(
                &self.pool,
                subject,
                account_id,
                &amount,
                currency_code.as_deref(),
                &checked_at,
            )
            .await
        })
    }
}
