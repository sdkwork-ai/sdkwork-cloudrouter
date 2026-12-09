import type { I18nMessageBundle } from '../types';

/**
 * Domain Center certificate copy (en/zh).
 *
 * Split from `domain-center.ts` to keep each business resource within the
 * i18n size budget; `resources/index.ts` merges both bundles.
 */
export const adminDomainCenterCertificateMessages: I18nMessageBundle = {
  en: {
    // Certificates
    'admin.domainCenter.certificates.title': 'Certificates',
    'admin.domainCenter.certificates.description':
      'Issue one certificate per domain: enter the domain, publish the TXT record the platform generates at your DNS provider, then issue and download. Certificates are archived in the drive library and renewed automatically.',
    'admin.domainCenter.certificates.search': 'Filter this page',
    'admin.domainCenter.certificates.searchHint':
      'The API filters certificates per page; this box searches the rows on the current page.',
    'admin.domainCenter.certificates.count': '{{count}} certificates',
    'admin.domainCenter.certificates.loading': 'Loading certificates...',
    'admin.domainCenter.certificates.loadError': 'Certificates could not be loaded',
    'admin.domainCenter.certificates.empty': 'No certificate issued yet',
    'admin.domainCenter.certificates.emptyDesc':
      'Add a domain you control, publish the TXT record the platform generates at your DNS provider, then issue and download the certificate.',
    'admin.domainCenter.certificates.emptyFiltered': 'No certificate on this page matches',
    'admin.domainCenter.certificates.emptyFilteredDesc':
      'The filter only covers the current page. Clear it, or move to another page.',
    'admin.domainCenter.certificates.actions.issue': 'Issue certificate',
    'admin.domainCenter.certificates.actions.addDomain': 'Add a domain to certify',
    'admin.domainCenter.certificates.actions.generateRecords': 'Generate DNS verification records',
    'admin.domainCenter.certificates.actions.renew': 'Renew now',
    'admin.domainCenter.certificates.actions.history': 'Renewal history',
    'admin.domainCenter.certificates.daysLeft': '{{days}}d',
    'admin.domainCenter.certificates.renewBefore': 'renew {{days}}d before',
    'admin.domainCenter.certificates.autoRenew': 'Auto renew',
    'admin.domainCenter.certificates.manualRenew': 'Manual renew',
    'admin.domainCenter.certificates.renewRequested': 'Renewal planned for {{name}}.',
    'admin.domainCenter.certificates.renewalUnavailable.awaitingPresentation':
      'Renewal waiting for you: publish the new TXT record, then verify',
    'admin.domainCenter.certificates.renewalUnavailable.inProgress':
      'A renewal is already in progress',
    'admin.domainCenter.certificates.renewalUnavailable.noAccount':
      'Add a certificate authority account before renewing',
    'admin.domainCenter.certificates.renewalUnavailable.neverIssued':
      'This certificate has never been issued',
    'admin.domainCenter.certificates.renewalUnavailable.unmanaged':
      'A custom certificate is uploaded, not renewed',
    'admin.domainCenter.certificates.renewalUnavailable.revoked':
      'A revoked certificate cannot be renewed; issue a new one',
    'admin.domainCenter.certificates.renewalDialog.title': 'Renew {{name}}',
    'admin.domainCenter.certificates.renewalDialog.description':
      'A DNS-01 certificate is renewed through a new TXT record. Publish the record the new order publishes, then release validation here.',
    'admin.domainCenter.certificates.renewalDialog.verify': 'Verify now',
    'admin.domainCenter.certificates.renewalDialog.relayTitle': 'TXT record for the renewal',
    'admin.domainCenter.certificates.renewalDialog.relayHint':
      'This is the record the NEW order waits for. It differs from the record you published for the original certificate — replace the old value, do not add a second one.',
    'admin.domainCenter.certificates.renewalDialog.planned':
      'Renewal planned. The TXT record below appears as soon as the new order is placed.',
    'admin.domainCenter.certificates.renewalDialog.plannedManaged':
      'Renewal planned. The platform presents this certificate’s challenge, so it finishes without you.',
    'admin.domainCenter.certificates.renewalDialog.managed':
      'The platform presents this certificate’s challenge, so the renewal completes without you. You can close this dialog.',
    'admin.domainCenter.certificates.renewalDialog.active':
      'The renewal finished: the certificate now serves the new version.',
    'admin.domainCenter.certificates.renewalDialog.failed':
      'The renewal failed. Check the renewal history for the reason before trying again.',
    'admin.domainCenter.certificates.actions.edit': 'Edit renewal settings',
    'admin.domainCenter.certificates.actions.revoke': 'Revoke at the authority',
    'admin.domainCenter.certificates.revoke.title': 'Revoke this certificate?',
    'admin.domainCenter.certificates.revoke.description':
      'The authority is asked first. If it refuses, nothing changes and the certificate keeps serving. Once revoked, the name is withdrawn from the edge and the record stays for audit.',
    'admin.domainCenter.certificates.revoke.reason.label':
      'Reason recorded at the authority',
    'admin.domainCenter.certificates.revoke.reason.keyCompromise': 'Key compromise',
    'admin.domainCenter.certificates.revoke.reason.affiliationChanged':
      'Affiliation changed',
    'admin.domainCenter.certificates.revoke.reason.superseded': 'Superseded',
    'admin.domainCenter.certificates.revoke.reason.cessation':
      'Cessation of operation',
    'admin.domainCenter.certificates.revoke.reason.privilegeWithdrawn':
      'Privilege withdrawn',
    'admin.domainCenter.certificates.revoke.submit': 'Revoke',
    'admin.domainCenter.certificates.revoke.submitting': 'Revoking…',
    'admin.domainCenter.certificates.revoke.errors.failed':
      'The authority refused the revocation; the certificate is still in service',
    'admin.domainCenter.certificates.revoke.errors.unsupported':
      'This API version cannot revoke certificates. Update the control plane first.',
    'admin.domainCenter.certificates.revoked.title': 'Revoked certificates',
    'admin.domainCenter.certificates.revoked.count': '{{count}} record(s)',
    'admin.domainCenter.certificates.revoked.empty':
      'No certificate has been revoked on this tenant.',
    'admin.domainCenter.certificates.revoked.timeUnknown': 'time not recorded',
    'admin.domainCenter.certificates.revoked.errors.load':
      'Revoked certificates could not be read',
    'admin.domainCenter.certificates.revoked.errors.unsupported':
      'This API version cannot list revoked certificates. Update the control plane first.',
    'admin.domainCenter.certificates.edit.title': 'Edit {{name}}',
    'admin.domainCenter.certificates.edit.description':
      'These settings change how the certificate is renewed. They take effect from the next renewal; the current version stays valid until then.',
    'admin.domainCenter.certificates.edit.immutable':
      'The domain and its verification mode cannot be changed: listeners and the drive archive refer to them. Issue a new certificate for a different set of names.',
    'admin.domainCenter.certificates.edit.saving': 'Saving…',
    'admin.domainCenter.certificates.edit.renewBeforeRange': 'Enter a whole number between 7 and 90.',
    'admin.domainCenter.certificates.edit.errors.save': 'Certificate settings could not be saved',
    'admin.domainCenter.certificates.edit.errors.unsupported':
      'This API version cannot change certificate settings. Update the control plane first.',
    'admin.domainCenter.certificates.edit.txt.title': 'TXT authorization',
    'admin.domainCenter.certificates.edit.txt.storedHint':
      'The records are stored with this order. Reopen this dialog after a refresh to see them again; if they were deleted from DNS, re-add the same values.',
    'admin.domainCenter.certificates.edit.txt.readFailed':
      'The TXT records could not be read. Refresh and try again.',
    'admin.domainCenter.certificates.edit.txt.empty':
      'No TXT record is prepared yet. It appears here as soon as the order reaches the presentation step (usually a few seconds).',
    'admin.domainCenter.certificates.edit.txt.expired':
      'The TXT records have expired. Start a new order for this domain.',
    'admin.domainCenter.certificates.edit.txt.released':
      'Validation released. The certificate authority is checking the TXT record now.',
    'admin.domainCenter.certificates.edit.txt.stillChecking':
      'Validation was released. The certificate authority is still checking the TXT record; the list updates when it settles.',
    'admin.domainCenter.certificates.edit.txt.checkFailed':
      'The DNS check could not be completed. Try again in a moment.',
    'admin.domainCenter.certificates.edit.txt.releaseFailed':
      'The certificate could not be issued yet.',
    'admin.domainCenter.certificates.activation.label': 'Serving',
    'admin.domainCenter.certificates.activation.enable': 'Serve {{name}} for its domain names',
    'admin.domainCenter.certificates.activation.disable': 'Withdraw {{name}} from name resolution',
    'admin.domainCenter.certificates.activation.enabled':
      '{{name}} now answers its names. The edge picks this up on its next refresh.',
    'admin.domainCenter.certificates.activation.disabled':
      '{{name}} no longer answers its names. If another enabled certificate covers them, that one takes over.',
    'admin.domainCenter.certificates.activation.error':
      'Certificate resolution could not be changed',
    'admin.domainCenter.certificates.activation.unsupported':
      'This API version cannot switch certificate resolution. Update the control plane first.',
    'admin.domainCenter.acmeAccounts.title': 'Certificate authority account',
    'admin.domainCenter.acmeAccounts.pageDescription':
      '证书在 CA 账户下签发：平台保留一个供管理端使用的默认账户，组织保留一个成员共享的账户，每个用户保留自己的账户——完成登记才能开出证书订单。',
    'admin.domainCenter.acmeAccounts.description':
      'Shared by every certificate and every user of this tenant: one active account per authority is what opens certificate orders. Creating a certificate before this exists fails with “no certificate authority account”.',
    'admin.domainCenter.acmeAccounts.refresh': 'Refresh',
    'admin.domainCenter.acmeAccounts.add': 'Add account',
    'admin.domainCenter.acmeAccounts.loading': 'Loading accounts…',
    'admin.domainCenter.acmeAccounts.missing':
      'No certificate authority account yet. Certificates cannot be issued until one is added.',
    'admin.domainCenter.acmeAccounts.inactive':
      'Every account on this tenant is inactive, so no order can be opened. Add an active account.',
    'admin.domainCenter.acmeAccounts.created':
      'Account for {{profile}} is now in effect. Certificates can be issued from now on.',
    'admin.domainCenter.acmeAccounts.profile.production': "Let's Encrypt",
    'admin.domainCenter.acmeAccounts.profile.staging': "Let's Encrypt staging",
    'admin.domainCenter.acmeAccounts.defaultBadge': 'default',
    'admin.domainCenter.acmeAccounts.ownerPlatform': 'platform',
    'admin.domainCenter.acmeAccounts.status.active': 'Active',
    'admin.domainCenter.acmeAccounts.status.disabled': 'Disabled',
    'admin.domainCenter.acmeAccounts.status.invalid': 'Invalid',
    'admin.domainCenter.acmeAccounts.errors.load':
      'Certificate authority accounts could not be read',
    'admin.domainCenter.acmeAccounts.errors.create': 'The account could not be registered',
    'admin.domainCenter.acmeAccounts.errors.update': 'The account could not be updated',
    'admin.domainCenter.acmeAccounts.retire': 'Retire',
    'admin.domainCenter.acmeAccounts.reactivate': 'Activate',
    'admin.domainCenter.acmeAccounts.retired':
      'The account is retired. Certificates bound to it will fail to renew until it is re-activated or they are re-issued.',
    'admin.domainCenter.acmeAccounts.reactivated':
      'The account is active again. Certificates can be issued under it.',
    'admin.domainCenter.acmeAccounts.errors.unsupported':
      'This API version cannot manage certificate authority accounts. Update the control plane first.',
    'admin.domainCenter.acmeAccounts.environment.default':
      'Deployment default authority: {{directory}}',
    'admin.domainCenter.acmeAccounts.environment.noEngine':
      'This deployment does not issue certificates itself.',
    'admin.domainCenter.acmeAccounts.environment.notPersisted':
      'Account credentials are not persisted: every restart registers a new account with the authority.',
    'admin.domainCenter.acmeAccounts.dialog.title': 'Add certificate authority account',
    'admin.domainCenter.acmeAccounts.dialog.description':
      'This authorizes the tenant to request certificates from one authority. It is shared by every user and every certificate of the tenant.',
        'admin.domainCenter.acmeAccounts.dialog.owner': 'Account owner',
    'admin.domainCenter.acmeAccounts.dialog.ownerPlatphorm':
      'Platform default (used by administration)',
    'admin.domainCenter.acmeAccounts.dialog.ownerUser': 'My own account',
    'admin.domainCenter.acmeAccounts.dialog.ownerPlatformHint':
      'Answers for certificates issued from the administration surface.',
    'admin.domainCenter.acmeAccounts.dialog.ownerUserHint':
      'Registered to you; required before you can request certificates for your own domains.',
    'admin.domainCenter.acmeAccounts.dialog.setDefault':
      'Make this the default account for this authority',
    'admin.domainCenter.acmeAccounts.dialog.profile': 'Authority',
    'admin.domainCenter.acmeAccounts.dialog.contact': 'Contact email',
    'admin.domainCenter.acmeAccounts.dialog.contactHint':
      'The authority sends expiry notices here.',
    'admin.domainCenter.acmeAccounts.dialog.directory': 'Directory',
    'admin.domainCenter.acmeAccounts.dialog.alreadyActive':
      'This tenant already has an active account for this authority. One active account per authority keeps the effective one unambiguous — retire the current one before adding another.',
    'admin.domainCenter.acmeAccounts.dialog.saving': 'Registering…',
    'admin.domainCenter.acmeAccounts.dialog.submit': 'Register account',
    'admin.domainCenter.certificates.submitting': 'Requesting...',
    'admin.domainCenter.certificates.loadingHostnames': 'Loading hostnames...',
    'admin.domainCenter.certificates.hostnamesError': 'Hostnames could not be loaded',
    'admin.domainCenter.certificates.noHostnames': 'This zone has no hostname yet.',
    'admin.domainCenter.certificates.errors.renew': 'Renewal could not be planned',
    'admin.domainCenter.certificates.errors.delete': 'Certificate could not be removed',
    'admin.domainCenter.certificates.errors.issue': 'Certificate could not be requested',
    'admin.domainCenter.certificates.errors.acmeUserAccountRequired':
      'You have no active CA account. Register one on the CA accounts page, or pick an existing account, before requesting a certificate.',
    'admin.domainCenter.certificates.errors.acmeDefaultAccountRequired':
      'This tenant has no active default CA account. Register a platform CA account on the CA accounts page first.',
    'admin.domainCenter.certificates.errors.acmeOrganizationAccountRequired':
      'This organization has no active CA account. Register one before requesting a certificate.',
    'admin.domainCenter.certificates.errors.acmeAccountInactive':
      'The selected CA account is not active. Reactivate it or choose another account.',
    'admin.domainCenter.certificates.errors.acmeAccountForbidden':
      'The selected CA account belongs to someone else. Choose an account you may issue under.',
    'admin.domainCenter.certificates.errors.acmeAccountNotFound':
      'The selected CA account no longer exists. Refresh the list and choose again.',
    'admin.domainCenter.certificates.errors.acmeAccountProfileMismatch':
      'The selected CA account belongs to a different certificate authority. Pick an account of the chosen authority.',
    'admin.domainCenter.certificates.errors.acmeDirectoryMismatch':
      'The certificate authority and the selected CA account point at different ACME directories. Match them and try again.',
    'admin.domainCenter.certificates.errors.identifierNotVerified':
      'One of the domains is not verified for this tenant. Verify ownership of the domain first.',
    'admin.domainCenter.certificates.errors.identifierSourceConflict':
      'Send either registered hostname ids or typed domains, not both.',
    'admin.domainCenter.certificates.errors.orderInProgress':
      'An order for these names is already in progress on this CA account. Finish or cancel it before opening another — the CA reuses one pending order for the same names, so two orders cannot both complete.',
    'admin.domainCenter.certificates.errors.revokedCannotRenew':
      'This certificate was revoked and cannot be renewed; request a new certificate.',
    'admin.domainCenter.certificates.errors.renewalInProgress':
      'A renewal is already in progress for this certificate. Wait for it to finish.',
    'admin.domainCenter.certificates.delete.title': 'Delete certificate',
    'admin.domainCenter.certificates.delete.description':
      'Remove {{name}} and every stored version? Remove it from listeners and certificates first; an active TLS listener referencing it will stop being served.',
    'admin.domainCenter.certificates.dialog.issueTitle': 'Issue certificate',
    'admin.domainCenter.certificates.dialog.issueDesc':
      'Select verified hostnames as identifiers. A wildcard covers only the wildcard itself; add the bare domain as a separate identifier or certificate, and it always validates through DNS-01.',
    'admin.domainCenter.certificates.dialog.issueManualDesc':
      'Enter any domain you control. We generate the DNS-01 TXT records; no hostname pre-verification or DNS cloud account is required.',
    'admin.domainCenter.certificates.fields.certName': 'Certificate name',
    'admin.domainCenter.certificates.fields.caProfile': 'Certificate authority',
    'admin.domainCenter.certificates.fields.acmeAccount': 'CA account',
    'admin.domainCenter.certificates.fields.acmeAccountHint':
      'The CA identity that signs this certificate; it is shared by every certificate it issues.',
    'admin.domainCenter.certificates.fields.scope': 'Certificate scope',
    'admin.domainCenter.certificates.fields.validationMethod': 'Validation method',
    'admin.domainCenter.certificates.fields.keyAlgorithm': 'Key algorithm',
    'admin.domainCenter.certificates.fields.renewBeforeDays': 'Renew before expiry (days)',
    'admin.domainCenter.certificates.fields.renewBeforeHint': '7–90; floored at one third of the lifetime',
    'admin.domainCenter.certificates.fields.providerAccountHint': 'Optional override for DNS-01 presentation',
    'admin.domainCenter.certificates.fields.autoRenew': 'Keep this certificate renewed automatically (recommended)',
    'admin.domainCenter.certificates.fields.identifiers': 'Hostname identifiers',
    'admin.domainCenter.certificates.fields.identifiersHint': 'Only verified hostnames can be selected',
    'admin.domainCenter.certificates.fields.identifiersManualHint':
      'Enter any domain you control. Manual DNS-01 proves ownership when you publish the generated TXT record.',
    'admin.domainCenter.certificates.fields.dnsZone': 'DNS zone',
    'admin.domainCenter.certificates.fields.noZone': 'No zone — enter any domain',
    'admin.domainCenter.certificates.fields.enterDomainAbove':
      'Enter any domain above to generate its DNS-01 records.',
    'admin.domainCenter.certificates.fields.identifiersRequired':
      'Enter at least one domain you control.',
    'admin.domainCenter.certificates.fields.hostnameInputLabel': 'Type a hostname',
    'admin.domainCenter.certificates.fields.hostnameAdd': 'Add',
    'admin.domainCenter.certificates.fields.identifiersEmpty': 'No hostname added yet',
    'admin.domainCenter.certificates.fields.hostnameInputPlaceholder': 'app.example.com, *.example.com',
    'admin.domainCenter.certificates.fields.hostnameInputHint':
      'Press Enter or type a comma after each name. Lower-case and duplicate names are normalized.',
    'admin.domainCenter.certificates.fields.hostnameEmpty': 'No hostname added yet.',
    'admin.domainCenter.certificates.fields.hostnameRemove': 'Remove {{hostname}}',
    'admin.domainCenter.certificates.fields.hostnameInvalid': 'Not a valid certificate hostname',
    'admin.domainCenter.certificates.fields.hostnameRejectedServer':
      'The control plane rejected {{hostname}}: it is not a verified hostname of this tenant.',
    'admin.domainCenter.certificates.fields.hostnameDuplicate': 'That hostname is already in the list.',
    'admin.domainCenter.certificates.fields.suggestions': 'Verified hostnames',
    'admin.domainCenter.certificates.fields.suggestionsManual': 'Optional hostname suggestions',
    'admin.domainCenter.certificates.fields.suggestionsHint': 'Click one to add it',
    'admin.domainCenter.certificates.fields.suggestionsEmpty': 'No verified hostname matches.',
    'admin.domainCenter.certificates.fields.suggestionUnverified': 'Not verified yet — finish verification first',
    'admin.domainCenter.certificates.fields.suggestionManualUnverified':
      'Not pre-verified — DNS-01 will confirm ownership',
    'admin.domainCenter.certificates.fields.suggestionsLoading': 'Loading hostnames...',
    'admin.domainCenter.certificates.fields.presentationMode': 'Verification mode',
    'admin.domainCenter.certificates.fields.presentationManaged': 'Automatic (the cloud account writes the DNS-01 record)',
    'admin.domainCenter.certificates.fields.presentationManagedDesc':
      'The control plane asks your DNS cloud account to publish and withdraw the TXT record, then waits for the CA.',
    'admin.domainCenter.certificates.fields.presentationManual': 'Manual (you add the TXT record at your DNS provider)',
    'admin.domainCenter.certificates.fields.presentationManualDesc':
      'For hostnames whose DNS is not connected to a cloud account. The records are shown after you submit; you publish them, then confirm.',
    'admin.domainCenter.certificates.fields.validationHttp01Manual':
      'HTTP-01 cannot be completed manually: the edge webroot is written by the platform.',
    'admin.domainCenter.certificates.fields.validationWildcard':
      'A wildcard certificate always validates through DNS-01.',
    'admin.domainCenter.certificates.fields.validationModeForced':
      'Forced by the chosen verification mode.',
    'admin.domainCenter.certificates.fields.validationDisabled': 'Not available for this mode.',
    'admin.domainCenter.certificates.fields.providerAccountManual':
      'Not used in manual mode; you publish the records yourself.',
    'admin.domainCenter.certificates.progress.title': 'Issuing {{name}}',
    'admin.domainCenter.certificates.progress.description':
      'The certificate is being requested from the CA. This panel follows it until it is active or has failed.',
    'admin.domainCenter.certificates.progress.phase': 'Step',
    'admin.domainCenter.certificates.progress.phaseRequested': 'Request submitted',
    'admin.domainCenter.certificates.progress.phaseWaiting': 'Waiting for the certificate authority',
    'admin.domainCenter.certificates.progress.phaseAwaitingRecords': 'Waiting for your DNS records',
    'admin.domainCenter.certificates.progress.phaseActive': 'Certificate active',
    'admin.domainCenter.certificates.progress.phaseFailed': 'Issuance failed',
    'admin.domainCenter.certificates.progress.attempt': 'Check {{attempt}} of {{max}}',
    'admin.domainCenter.certificates.progress.paused':
      'Polling paused while this tab is in the background; it resumes when you return.',
    'admin.domainCenter.certificates.progress.exhausted':
      'Still not active after {{max}} checks. The order continues on the server; refresh the list to see the final state.',
    'admin.domainCenter.certificates.progress.manualUnsupported':
      'Manual verification needs a control plane that returns the DNS records, and this console build is talking to an older API. The certificate was submitted; open it from the list to check its state.',
    'admin.domainCenter.certificates.manual.title': 'Publish these DNS records',
    'admin.domainCenter.certificates.manual.description':
      'Add exactly these TXT records at your DNS provider, then confirm. Publication can take a few minutes to propagate.',
    'admin.domainCenter.certificates.manual.identifier': 'Hostname',
    'admin.domainCenter.certificates.manual.recordName': 'Record name',
    'admin.domainCenter.certificates.manual.relativeName': 'Host (relative to the zone)',
    'admin.domainCenter.certificates.manual.recordType': 'Type',
    'admin.domainCenter.certificates.manual.recordValue': 'Value',
    'admin.domainCenter.certificates.manual.expiresIn': 'Expires in {{countdown}}',
    'admin.domainCenter.certificates.manual.expired':
      'These records have expired. Restart the certificate from the list to get a fresh set.',
    'admin.domainCenter.certificates.manual.copyValue': 'Copy value',
    'admin.domainCenter.certificates.manual.copied': 'Copied',
    'admin.domainCenter.certificates.manual.copyFailed': 'Copy failed; select the value and copy it manually',
    'admin.domainCenter.certificates.manual.copyAll': 'Copy all records',
    'admin.domainCenter.certificates.manual.nothingToDo':
      'This order has already been released for validation.',
    'admin.domainCenter.certificates.manual.verify': 'I have added them, verify now',
    'admin.domainCenter.certificates.manual.verifying': 'Verifying...',
    'admin.domainCenter.certificates.manual.accepted':
      'Your release was recorded. The certificate authority is validating the records now.',
    'admin.domainCenter.certificates.manual.notVisible':
      'A resolver still cannot see the TXT record. DNS may need more time, or the record is not published yet.',
    'admin.domainCenter.certificates.manual.waiting':
      'The challenge records appear as soon as the certificate authority order is prepared.',
    'admin.domainCenter.certificates.manual.releasedWaiting':
      'The records are published. Waiting for the certificate authority to validate them.',
    'admin.domainCenter.certificates.manual.statusPending': 'Pending',
    'admin.domainCenter.certificates.manual.statusProcessing': 'Validating',
    'admin.domainCenter.certificates.manual.statusValid': 'Valid',
    'admin.domainCenter.certificates.manual.statusInvalid': 'Invalid',
    'admin.domainCenter.certificates.manual.validatedHint':
      'The challenge has already been validated. Press “Issue the certificate” to finish.',
    'admin.domainCenter.certificates.result.title': 'Certificate issued',
    'admin.domainCenter.certificates.result.description': '{{name}} is active and served by the deployment engine.',
    'admin.domainCenter.certificates.result.issuer': 'Issuer',
    'admin.domainCenter.certificates.result.validity': 'Validity',
    'admin.domainCenter.certificates.result.san': 'Names covered',
    'admin.domainCenter.certificates.artifact.download': 'Download certificate ZIP',
    'admin.domainCenter.certificates.artifact.downloading': 'Preparing ZIP…',
    'admin.domainCenter.certificates.artifact.downloaded': 'Certificate ZIP downloaded.',
    'admin.domainCenter.certificates.artifact.hint':
      'The ZIP contains the public certificate files. The private key stays in the secret manager and is never downloaded.',
    'admin.domainCenter.certificates.artifact.errors.download': 'Certificate ZIP could not be downloaded',
    'admin.domainCenter.certificates.artifact.errors.invalidBase64':
      'The server returned archive content this browser could not decode.',
    'admin.domainCenter.certificates.artifact.errors.invalidMediaType':
      'The server returned an unexpected archive type.',
    'admin.domainCenter.certificates.artifact.errors.sizeMismatch':
      'The downloaded archive size does not match the server metadata.',
    'admin.domainCenter.certificates.artifact.errors.checksumUnavailable':
      'This browser is not in a secure context, so the archive checksum cannot be verified.',
    'admin.domainCenter.certificates.artifact.errors.checksumMismatch':
      'The downloaded archive failed its checksum check and was not saved.',
    'admin.domainCenter.certificates.artifact.errors.downloadUnsupported':
      'This browser cannot save the certificate archive.',
    'admin.domainCenter.certificates.artifact.errors.invalidDownloadUrl':
      'The control plane sent an archive address this console refuses to open.',
    'admin.domainCenter.certificates.artifact.errors.unavailable':
      'This API version cannot package the certificate archive.',
    'admin.domainCenter.certificates.artifact.downloadedPacked':
      'Certificate ZIP downloaded — packed on the server from the certificate library folder.',
    'admin.domainCenter.certificates.issue.title': 'Issue a certificate',
    'admin.domainCenter.certificates.issue.description':
      'One domain at a time. Add the TXT record we generate at your DNS provider, then issue the certificate — no DNS cloud account is needed.',
    'admin.domainCenter.certificates.issue.domainStep': 'Enter the domain to certify',
    'admin.domainCenter.certificates.issue.domainStepHint':
      "One hostname per certificate. A leading *. covers that domain's subdomains through DNS-01; the bare domain is a separate certificate.",
    'admin.domainCenter.certificates.issue.domainLabel': 'Domain',
    'admin.domainCenter.certificates.issue.wildcardHint':
      'Wildcard: covers every one-level subdomain of {{apex}}. The bare domain itself is not included — request a separate certificate if you need it.',
    'admin.domainCenter.certificates.issue.registered': 'Registered:',
    'admin.domainCenter.certificates.issue.planIdentifier': 'Certificate covers',
    'admin.domainCenter.certificates.issue.planName': 'Certificate name',
    'admin.domainCenter.certificates.issue.planMethod': 'Validation',
    'admin.domainCenter.certificates.issue.planMethodValue':
      'DNS-01 — you publish the TXT record at your DNS provider',
    'admin.domainCenter.certificates.issue.advanced': 'Advanced settings',
    'admin.domainCenter.certificates.issue.accountsAutomatic': 'Automatic (this caller’s account)',
    'admin.domainCenter.certificates.issue.accountsLoading': 'Reading CA accounts…',
    'admin.domainCenter.certificates.issue.accountsMissing':
      'No account is registered for this authority. Issuance is refused until one is added on the CA accounts page.',
    'admin.domainCenter.certificates.issue.accountsUnavailable': 'CA accounts could not be read',
    'admin.domainCenter.certificates.issue.startOver': 'Certify a different domain instead',
    'admin.domainCenter.certificates.authorize.action': 'Get the TXT authorization',
    'admin.domainCenter.certificates.authorize.created':
      'Order created for {{domain}}. The TXT record below is the proof the CA will check.',
    'admin.domainCenter.certificates.authorize.title': 'TXT authorization',
    'admin.domainCenter.certificates.authorize.hint':
      'Add the record(s) at your DNS provider exactly as shown, press “Check DNS” to confirm they are visible, then press “Issue the certificate”. The check is read-only and can be repeated while DNS propagates.',
    'admin.domainCenter.certificates.authorize.refresh': 'Refresh',
    'admin.domainCenter.certificates.authorize.check': 'Check DNS',
    'admin.domainCenter.certificates.authorize.checking': 'Checking DNS…',
    'admin.domainCenter.certificates.authorize.checkFailed':
      'The DNS check could not be completed. Try again in a moment.',
    'admin.domainCenter.certificates.authorize.checkAllVisible':
      'DNS check passed — every TXT value is visible. You can issue the certificate now.',
    'admin.domainCenter.certificates.authorize.checkAllVisibleDetail':
      'Checked {{count}} TXT value(s) at {{time}}.',
    'admin.domainCenter.certificates.authorize.checkMissing':
      'DNS check did not find {{count}} of {{total}} TXT value(s) yet. DNS may still be propagating; check again in a few minutes.',
    'admin.domainCenter.certificates.authorize.blockedReleased':
      'Validation has been released — waiting for the certificate authority to check the TXT record.',
    'admin.domainCenter.certificates.authorize.orderFailed':
      'This order failed: {{code}}. Start a new order for this domain.',
    'admin.domainCenter.certificates.authorize.blockedExpired':
      'The TXT records have expired. Start a new order for this domain.',
    'admin.domainCenter.certificates.authorize.blockedInvalid':
      'The challenge was rejected. Start a new order for this domain.',
    'admin.domainCenter.certificates.authorize.blockedPreparing':
      'Preparing the challenge… the issue button unlocks when the TXT record is ready.',
    'admin.domainCenter.certificates.authorize.sharedRecordHint':
      'A wildcard certificate covers both “{{wildcard}}” and “{{apex}}”. Both values use the same TXT record name “{{recordName}}” and must exist at the same time — this is one DNS record with two values, not a duplicate.',
    'admin.domainCenter.certificates.authorize.preparing':
      'Preparing the challenge… the record appears here as soon as the order is placed (usually a few seconds).',
    'admin.domainCenter.certificates.authorize.noAccount':
      'No TXT record can be created yet: this account has no certificate authority account. Add one, then press “Refresh” — the record appears once the order is placed.',
    'admin.domainCenter.certificates.authorize.noOrder':
      'This certificate has no order yet, so no record exists. Press “Refresh” after the order is requested again.',
    'admin.domainCenter.certificates.authorize.unavailable':
      'The TXT instructions could not be read from this API version.',
    'admin.domainCenter.certificates.authorize.pendingHint':
      'Published? Press “Issue the certificate”. If the record is not visible yet, the platform tells you before asking the CA.',
    'admin.domainCenter.certificates.authorize.issue': 'Issue the certificate',
    'admin.domainCenter.certificates.authorize.releasing': 'Releasing validation…',
    'admin.domainCenter.certificates.authorize.released':
      'Validation released. The certificate authority is checking your TXT record now.',
    'admin.domainCenter.certificates.authorize.releaseFailed':
      'The records are not visible yet. DNS may need a few more minutes.',
    'admin.domainCenter.certificates.authorize.copyName': 'Copy record name',
    'admin.domainCenter.certificates.authorize.copyRelativeName': 'Copy host name',
    'admin.domainCenter.certificates.authorize.copyValue': 'Copy record value',
    'admin.domainCenter.certificates.manual.expiredAction': 'Start a new order',
    'admin.domainCenter.certificates.manual.expiredBadge': 'Expired',
    'admin.domainCenter.certificates.result.failedTitle': 'Issuance failed for {{name}}',
    'admin.domainCenter.certificates.result.failedDescription':
      'The order stopped before the CA accepted it. A new order generates a new TXT record, so publish the new one instead of reusing the old value.',
    'admin.domainCenter.certificates.result.retryWithSameDomain': 'Start a new order for this domain',
    'admin.domainCenter.certificates.result.issueAnother': 'Issue another domain',
    'admin.domainCenter.certificates.result.downloadHint':
      'The ZIP is packed on the server from the certificate library folder and keeps its folder structure.',
    'admin.domainCenter.certificates.archive.title': 'Archive',
    'admin.domainCenter.certificates.archive.archived': 'Archived to the drive',
    'admin.domainCenter.certificates.archive.archivedNoLocation':
      'Archived to the drive; this API version does not report where.',
    'admin.domainCenter.certificates.archive.open': 'Open drive space',
    'admin.domainCenter.certificates.archive.openHint': 'Opens the drive space that stores this certificate',
    'admin.domainCenter.certificates.archive.storing': 'Archiving to the drive...',
    'admin.domainCenter.certificates.archive.pending': 'Queued for archiving',
    'admin.domainCenter.certificates.archive.failed': 'Archiving to the drive failed',
    'admin.domainCenter.certificates.archive.failedDesc':
      'The certificate is valid and served; only its archive copy is missing.',
    'admin.domainCenter.certificates.archive.retry': 'Retry archiving',
    'admin.domainCenter.certificates.archive.retrying': 'Retrying...',
    'admin.domainCenter.certificates.archive.retryQueued': 'Archive retry queued.',
    'admin.domainCenter.certificates.archive.skipped': 'Archiving is disabled for this deployment.',
    'admin.domainCenter.certificates.archive.unknown': 'Archive state is not reported by this API version.',
    'admin.domainCenter.certificates.archive.loading': 'Checking archive state...',
    'admin.domainCenter.certificates.archive.errors.retry': 'Archive retry could not be queued',
    'admin.domainCenter.certificates.dialog.progressTitle': 'Issuing certificate',
    'admin.domainCenter.certificates.dialog.actions.hide': 'Continue in the background',
    'admin.domainCenter.certificates.dialog.actions.done': 'Done',
    'admin.domainCenter.certificates.history.title': 'Renewal history',
    'admin.domainCenter.certificates.history.description':
      'Every attempt to replace {{name}}, with the validity window handed over so continuous coverage stays auditable.',
    'admin.domainCenter.certificates.history.attempt': 'Attempt',
    'admin.domainCenter.certificates.history.trigger': 'Trigger',
    'admin.domainCenter.certificates.history.status': 'Status',
    'admin.domainCenter.certificates.history.previousWindow': 'Previous window',
    'admin.domainCenter.certificates.history.newWindow': 'New window',
    'admin.domainCenter.certificates.history.finishedAt': 'Finished',
    'admin.domainCenter.certificates.history.loading': 'Loading history...',
    'admin.domainCenter.certificates.history.loadError': 'Renewal history could not be loaded',
    'admin.domainCenter.certificates.history.empty': 'No renewal attempted yet',
    'admin.domainCenter.certificates.history.emptyDesc': 'The first renewal creates an audited entry here.',
    'admin.domainCenter.certificates.history.manual': 'Manual',
    'admin.domainCenter.certificates.history.scheduled': 'Scheduled',
    'admin.domainCenter.certificates.history.attemptPlanned': 'Planned',
    'admin.domainCenter.certificates.history.attemptOrdered': 'Ordered',
    'admin.domainCenter.certificates.history.attemptSucceeded': 'Succeeded',
    'admin.domainCenter.certificates.history.attemptFailed': 'Failed',
    'admin.domainCenter.certificates.history.attemptSkipped': 'Skipped',
    'admin.domainCenter.certificates.history.attemptCancelled': 'Cancelled',

  },
  zh: {
    // Certificates
    'admin.domainCenter.certificates.title': '证书管理',
    'admin.domainCenter.certificates.description':
      '一次为一个域名签发证书：输入域名 → 获取并复制 TXT 授权信息 → 到 DNS 服务商添加记录 → 生成证书并下载。证书同时归档到云盘证书库并自动续期。',
    'admin.domainCenter.certificates.search': '筛选本页',
    'admin.domainCenter.certificates.searchHint': '该接口按页过滤证书；此输入框只搜索当前页的行。',
    'admin.domainCenter.certificates.count': '{{count}} 张证书',
    'admin.domainCenter.certificates.loading': '正在加载证书...',
    'admin.domainCenter.certificates.loadError': '证书加载失败',
    'admin.domainCenter.certificates.empty': '尚未签发证书',
    'admin.domainCenter.certificates.emptyDesc':
      '添加一个你控制的域名，在 DNS 服务商处发布系统生成的 TXT 记录，然后生成并下载证书。',
    'admin.domainCenter.certificates.emptyFiltered': '本页没有符合条件的证书',
    'admin.domainCenter.certificates.emptyFilteredDesc': '筛选只作用于当前页。请清除筛选，或切换到其他页。',
    'admin.domainCenter.certificates.actions.issue': '签发证书',
    'admin.domainCenter.certificates.actions.addDomain': '添加签发证书的域名',
    'admin.domainCenter.certificates.actions.generateRecords': '生成 DNS 验证记录',
    'admin.domainCenter.certificates.actions.renew': '立即续期',
    'admin.domainCenter.certificates.actions.history': '续期历史',
    'admin.domainCenter.certificates.daysLeft': '{{days}} 天',
    'admin.domainCenter.certificates.renewBefore': '到期前 {{days}} 天续期',
    'admin.domainCenter.certificates.autoRenew': '自动续期',
    'admin.domainCenter.certificates.manualRenew': '手动续期',
    'admin.domainCenter.certificates.renewRequested': '已为 {{name}} 安排续期。',
    'admin.domainCenter.certificates.renewalUnavailable.awaitingPresentation':
      '续期正在等你：发布新的 TXT 记录后执行验证',
    'admin.domainCenter.certificates.renewalUnavailable.inProgress': '续期正在进行中',
    'admin.domainCenter.certificates.renewalUnavailable.noAccount': '请先添加证书颁发机构账号，再续期',
    'admin.domainCenter.certificates.renewalUnavailable.neverIssued': '该证书尚未签发',
    'admin.domainCenter.certificates.renewalUnavailable.unmanaged':
      '自定义证书通过上传维护，不支持续期',
    'admin.domainCenter.certificates.renewalUnavailable.revoked': '已吊销的证书无法续期，请重新签发',
    'admin.domainCenter.certificates.renewalDialog.title': '续期 {{name}}',
    'admin.domainCenter.certificates.renewalDialog.description':
      'DNS-01 证书通过一条新的 TXT 记录完成续期。请发布新订单生成的记录，然后在此释放验证。',
    'admin.domainCenter.certificates.renewalDialog.verify': '立即验证',
    'admin.domainCenter.certificates.renewalDialog.relayTitle': '续期使用的 TXT 记录',
    'admin.domainCenter.certificates.renewalDialog.relayHint':
      '这是新订单等待的记录。它与原证书发布时的那条不同——请替换旧值，不要新增第二条。',
    'admin.domainCenter.certificates.renewalDialog.planned':
      '已安排续期。新订单提交后，下方会出现对应的 TXT 记录。',
    'admin.domainCenter.certificates.renewalDialog.plannedManaged':
      '已安排续期。该证书的验证由平台自动完成，无需你操作。',
    'admin.domainCenter.certificates.renewalDialog.managed':
      '该证书的验证由平台自动完成，续期会自动结束，可以关闭此对话框。',
    'admin.domainCenter.certificates.renewalDialog.active': '续期已完成：证书已切换到新版本。',
    'admin.domainCenter.certificates.renewalDialog.failed':
      '续期失败。请先查看续期历史了解原因，再重试。',
    'admin.domainCenter.certificates.actions.edit': '编辑续期设置',
    'admin.domainCenter.certificates.actions.revoke': '在颁发机构吊销',
    'admin.domainCenter.certificates.revoke.title': '确认吊销该证书？',
    'admin.domainCenter.certificates.revoke.description':
      '先请求颁发机构。若被拒绝，不会发生任何变更，证书继续服务。吊销成功后域名从边缘撤下，记录保留用于审计。',
    'admin.domainCenter.certificates.revoke.reason.label': '颁发机构记录的原因',
    'admin.domainCenter.certificates.revoke.reason.keyCompromise': '密钥泄露',
    'admin.domainCenter.certificates.revoke.reason.affiliationChanged': '归属变更',
    'admin.domainCenter.certificates.revoke.reason.superseded': '已被替代',
    'admin.domainCenter.certificates.revoke.reason.cessation': '停止运营',
    'admin.domainCenter.certificates.revoke.reason.privilegeWithdrawn': '权限撤回',
    'admin.domainCenter.certificates.revoke.submit': '吊销',
    'admin.domainCenter.certificates.revoke.submitting': '正在吊销…',
    'admin.domainCenter.certificates.revoke.errors.failed':
      '颁发机构拒绝了吊销，证书仍在服务中',
    'admin.domainCenter.certificates.revoke.errors.unsupported':
      '当前 API 版本不支持吊销证书，请先升级控制面。',
    'admin.domainCenter.certificates.revoked.title': '已吊销证书',
    'admin.domainCenter.certificates.revoked.count': '{{count}} 条记录',
    'admin.domainCenter.certificates.revoked.empty': '该租户尚无被吊销的证书。',
    'admin.domainCenter.certificates.revoked.timeUnknown': '未记录时间',
    'admin.domainCenter.certificates.revoked.errors.load': '已吊销证书读取失败',
    'admin.domainCenter.certificates.revoked.errors.unsupported':
      '当前 API 版本不支持列出已吊销证书，请先升级控制面。',
    'admin.domainCenter.certificates.edit.title': '编辑 {{name}}',
    'admin.domainCenter.certificates.edit.description':
      '这些设置决定证书如何续期，从下一次续期开始生效；当前版本在此之前一直有效。',
    'admin.domainCenter.certificates.edit.immutable':
      '域名与验证方式不可修改：监听器和网盘归档都引用了它们。如需覆盖其他域名，请重新签发一张证书。',
    'admin.domainCenter.certificates.edit.saving': '正在保存…',
    'admin.domainCenter.certificates.edit.renewBeforeRange': '请输入 7 到 90 之间的整数。',
    'admin.domainCenter.certificates.edit.errors.save': '证书设置保存失败',
    'admin.domainCenter.certificates.edit.errors.unsupported':
      '当前 API 版本不支持修改证书设置，请先升级控制面。',
    'admin.domainCenter.certificates.edit.txt.title': 'TXT 授权信息',
    'admin.domainCenter.certificates.edit.txt.storedHint':
      '这些记录随订单保存在平台。刷新页面后重新打开本弹窗仍可查看；若 DNS 里的记录被误删，按同样的值重新添加即可。',
    'admin.domainCenter.certificates.edit.txt.readFailed': 'TXT 授权信息读取失败，请刷新后重试。',
    'admin.domainCenter.certificates.edit.txt.empty':
      'TXT 记录尚未生成。订单进入授权步骤后（通常几秒）会显示在这里。',
    'admin.domainCenter.certificates.edit.txt.expired':
      'TXT 记录已过期，请为该域名重新创建订单。',
    'admin.domainCenter.certificates.edit.txt.released':
      '已放行校验，证书颁发机构正在检查 TXT 记录。',
    'admin.domainCenter.certificates.edit.txt.stillChecking':
      '已放行校验，证书颁发机构仍在检查 TXT 记录；完成后列表会自动更新。',
    'admin.domainCenter.certificates.edit.txt.checkFailed': '解析校验未能完成，请稍后重试。',
    'admin.domainCenter.certificates.edit.txt.releaseFailed': '暂时无法完成签发。',
    'admin.domainCenter.certificates.activation.label': '对外提供',
    'admin.domainCenter.certificates.activation.enable': '用 {{name}} 提供其域名解析',
    'admin.domainCenter.certificates.activation.disable': '将 {{name}} 撤出域名解析',
    'admin.domainCenter.certificates.activation.enabled':
      '{{name}} 已开始提供解析，边缘将在下次刷新后生效。',
    'admin.domainCenter.certificates.activation.disabled':
      '{{name}} 已停止提供解析。若同一域名下还有其它已开启的证书，将由那一张接管。',
    'admin.domainCenter.certificates.activation.error': '证书解析开关修改失败',
    'admin.domainCenter.certificates.activation.unsupported':
      '当前 API 版本不支持切换证书解析，请先升级控制面。',
    'admin.domainCenter.acmeAccounts.title': '证书颁发机构账号',
    'admin.domainCenter.acmeAccounts.pageDescription':
      'Certificates are issued under a CA account. The platform keeps one default account for administration, an organization keeps one shared by its members, and every user keeps their own — registration is what opens certificate orders.',
    'admin.domainCenter.acmeAccounts.description':
      '该租户的所有证书与所有用户共用：每个颁发机构有一个活动账号，才能开出证书订单。未添加就申请证书，会以“没有证书颁发机构账号”失败。',
    'admin.domainCenter.acmeAccounts.refresh': '刷新',
    'admin.domainCenter.acmeAccounts.add': '添加账号',
    'admin.domainCenter.acmeAccounts.loading': '正在加载账号…',
    'admin.domainCenter.acmeAccounts.missing':
      '还没有证书颁发机构账号。在添加之前无法签发证书。',
    'admin.domainCenter.acmeAccounts.inactive':
      '该租户的所有账号均已停用，无法开出订单。请添加一个活动账号。',
    'admin.domainCenter.acmeAccounts.created':
      '{{profile}} 账号已生效，现在可以签发证书。',
    'admin.domainCenter.acmeAccounts.profile.production': 'Let’s Encrypt',
    'admin.domainCenter.acmeAccounts.profile.staging': 'Let’s Encrypt 测试环境',
    'admin.domainCenter.acmeAccounts.defaultBadge': '默认',
    'admin.domainCenter.acmeAccounts.ownerPlatform': '平台',
    'admin.domainCenter.acmeAccounts.status.active': '活动',
    'admin.domainCenter.acmeAccounts.status.disabled': '已停用',
    'admin.domainCenter.acmeAccounts.status.invalid': '无效',
    'admin.domainCenter.acmeAccounts.errors.load': '证书颁发机构账号读取失败',
    'admin.domainCenter.acmeAccounts.errors.create': '账号登记失败',
    'admin.domainCenter.acmeAccounts.errors.update': '账号更新失败',
    'admin.domainCenter.acmeAccounts.retire': '停用',
    'admin.domainCenter.acmeAccounts.reactivate': '启用',
    'admin.domainCenter.acmeAccounts.retired':
      '账号已停用。固定引用它的证书在重新启用或重新签发之前，续期会失败。',
    'admin.domainCenter.acmeAccounts.reactivated': '账号已重新启用，可以继续签发证书。',
    'admin.domainCenter.acmeAccounts.errors.unsupported':
      '当前 API 版本不支持管理证书颁发机构账号，请先升级控制面。',
    'admin.domainCenter.acmeAccounts.environment.default':
      '部署默认颁发机构：{{directory}}',
    'admin.domainCenter.acmeAccounts.environment.noEngine':
      '该部署未托管证书签发。',
    'admin.domainCenter.acmeAccounts.environment.notPersisted':
      '账号凭据未持久化：每次重启都会向颁发机构注册新账号。',
    'admin.domainCenter.acmeAccounts.dialog.title': '添加证书颁发机构账号',
    'admin.domainCenter.acmeAccounts.dialog.description':
      '该操作授权本租户向某个颁发机构申请证书。租户内所有用户与所有证书共用它。',
    'admin.domainCenter.acmeAccounts.dialog.owner': '账户归属',
    'admin.domainCenter.acmeAccounts.dialog.ownerPlatphorm': '平台默认（管理端签发使用）',
    'admin.domainCenter.acmeAccounts.dialog.ownerUser': '我的账户',
    'admin.domainCenter.acmeAccounts.dialog.ownerPlatformHint':
      '承接管理端发起的证书签发。',
    'admin.domainCenter.acmeAccounts.dialog.ownerUserHint':
      '登记在你名下；申请自己的域名证书前必须先登记。',
    'admin.domainCenter.acmeAccounts.dialog.setDefault': '设为该颁发机构的默认账户',
    'admin.domainCenter.acmeAccounts.dialog.profile': '颁发机构',
    'admin.domainCenter.acmeAccounts.dialog.contact': '联系邮箱',
    'admin.domainCenter.acmeAccounts.dialog.contactHint': '颁发机构会把到期提醒发到这里。',
    'admin.domainCenter.acmeAccounts.dialog.directory': 'Directory',
    'admin.domainCenter.acmeAccounts.dialog.alreadyActive':
      '该租户已有此颁发机构的活动账号。每个颁发机构只保留一个活动账号，才能确定实际生效的是哪一个——请先停用现有账号再添加。',
    'admin.domainCenter.acmeAccounts.dialog.saving': '正在登记…',
    'admin.domainCenter.acmeAccounts.dialog.submit': '登记账号',
    'admin.domainCenter.certificates.submitting': '正在申请...',
    'admin.domainCenter.certificates.loadingHostnames': '正在加载主机名...',
    'admin.domainCenter.certificates.hostnamesError': '主机名加载失败',
    'admin.domainCenter.certificates.noHostnames': '该分区暂无主机名。',
    'admin.domainCenter.certificates.errors.renew': '续期安排失败',
    'admin.domainCenter.certificates.errors.delete': '证书移除失败',
    'admin.domainCenter.certificates.errors.issue': '证书申请失败',
    'admin.domainCenter.certificates.errors.acmeUserAccountRequired':
      '你还没有可用的 CA 账号。请先在“证书颁发机构账号”页面登记账号，或在签发弹窗中选择已有账号。',
    'admin.domainCenter.certificates.errors.acmeDefaultAccountRequired':
      '本租户还没有可用的默认 CA 账号。请先在“证书颁发机构账号”页面登记平台账号。',
    'admin.domainCenter.certificates.errors.acmeOrganizationAccountRequired':
      '本组织还没有可用的 CA 账号。请先登记账号再申请证书。',
    'admin.domainCenter.certificates.errors.acmeAccountInactive':
      '所选 CA 账号未处于活动状态。请重新启用该账号或改选其他账号。',
    'admin.domainCenter.certificates.errors.acmeAccountForbidden':
      '所选 CA 账号属于其他主体，你无权使用。请改选你有权使用的账号。',
    'admin.domainCenter.certificates.errors.acmeAccountNotFound':
      '所选 CA 账号已不存在。请刷新列表后重新选择。',
    'admin.domainCenter.certificates.errors.acmeAccountProfileMismatch':
      '所选 CA 账号属于另一个颁发机构。请选择与所选颁发机构一致的账号。',
    'admin.domainCenter.certificates.errors.acmeDirectoryMismatch':
      '证书颁发机构与所选 CA 账号指向不同的 ACME 目录。请统一后再试。',
    'admin.domainCenter.certificates.errors.identifierNotVerified':
      '其中有域名尚未在该租户下完成验证。请先完成域名归属验证。',
    'admin.domainCenter.certificates.errors.identifierSourceConflict':
      '主机名 id 与手填域名只能二选一，不能同时提交。',
    'admin.domainCenter.certificates.errors.orderInProgress':
      '该 CA 账户下已有针对这些域名的进行中订单。请先完成或取消该订单——CA 对相同域名会复用同一个待处理订单，两个订单无法同时完成。',
    'admin.domainCenter.certificates.errors.revokedCannotRenew':
      '该证书已被吊销，无法续期；请重新申请新证书。',
    'admin.domainCenter.certificates.errors.renewalInProgress':
      '该证书已有续期正在进行，请等待完成。',
    'admin.domainCenter.certificates.delete.title': '删除证书',
    'admin.domainCenter.certificates.delete.description':
      '删除 {{name}} 及其全部历史版本？请先从监听器与证书引用中移除；仍引用该证书的 TLS 监听将停止服务。',
    'admin.domainCenter.certificates.dialog.issueTitle': '签发证书',
    'admin.domainCenter.certificates.dialog.issueDesc':
      '选择已验证的主机名作为标识。通配符只覆盖通配符本身；裸域名需要单独作为标识或单独申请证书。通配符始终使用 DNS-01 验证。',
    'admin.domainCenter.certificates.dialog.issueManualDesc':
      '输入你控制的任意域名。系统会生成 DNS-01 TXT 记录，无需预先验证主机名，也无需配置 DNS 云账号。',
    'admin.domainCenter.certificates.fields.certName': '证书名称',
    'admin.domainCenter.certificates.fields.caProfile': '证书颁发机构',
    'admin.domainCenter.certificates.fields.acmeAccount': 'CA 账号',
    'admin.domainCenter.certificates.fields.acmeAccountHint':
      '签发本证书使用的 CA 身份；该账号下签发的所有证书共用它。',
    'admin.domainCenter.certificates.fields.scope': '证书范围',
    'admin.domainCenter.certificates.fields.validationMethod': '验证方式',
    'admin.domainCenter.certificates.fields.keyAlgorithm': '密钥算法',
    'admin.domainCenter.certificates.fields.renewBeforeDays': '到期前续期天数',
    'admin.domainCenter.certificates.fields.renewBeforeHint': '7–90 天；不少于证书有效期的三分之一',
    'admin.domainCenter.certificates.fields.providerAccountHint': '可选：覆盖 DNS-01 挑战使用的账号',
    'admin.domainCenter.certificates.fields.autoRenew': '自动保持续期（推荐）',
    'admin.domainCenter.certificates.fields.identifiers': '主机名标识',
    'admin.domainCenter.certificates.fields.identifiersHint': '仅可选择已验证的主机名',
    'admin.domainCenter.certificates.fields.identifiersManualHint':
      '输入你控制的任意域名。发布生成的 TXT 记录后，手动 DNS-01 验证即可证明域名所有权。',
    'admin.domainCenter.certificates.fields.dnsZone': 'DNS Zone',
    'admin.domainCenter.certificates.fields.noZone': '不关联 Zone — 输入任意域名',
    'admin.domainCenter.certificates.fields.enterDomainAbove': '在上方输入任意域名即可生成 DNS-01 记录。',
    'admin.domainCenter.certificates.fields.identifiersRequired': '请至少输入一个你控制的域名。',
    'admin.domainCenter.certificates.fields.hostnameInputLabel': '输入主机名',
    'admin.domainCenter.certificates.fields.hostnameAdd': '添加',
    'admin.domainCenter.certificates.fields.identifiersEmpty': '尚未添加主机名',
    'admin.domainCenter.certificates.fields.hostnameInputPlaceholder': 'app.example.com、*.example.com',
    'admin.domainCenter.certificates.fields.hostnameInputHint': '每输入一个名称按回车或用逗号分隔；系统会统一小写并去重。',
    'admin.domainCenter.certificates.fields.hostnameEmpty': '尚未添加主机名。',
    'admin.domainCenter.certificates.fields.hostnameRemove': '移除 {{hostname}}',
    'admin.domainCenter.certificates.fields.hostnameInvalid': '不是有效的证书主机名',
    'admin.domainCenter.certificates.fields.hostnameRejectedServer':
      '控制面拒绝了 {{hostname}}：它不是本租户已验证的主机名。',
    'admin.domainCenter.certificates.fields.hostnameDuplicate': '该主机名已在列表中。',
    'admin.domainCenter.certificates.fields.suggestions': '已验证主机名',
    'admin.domainCenter.certificates.fields.suggestionsManual': '可选主机名建议',
    'admin.domainCenter.certificates.fields.suggestionsHint': '点击即可添加',
    'admin.domainCenter.certificates.fields.suggestionsEmpty': '没有匹配的已验证主机名。',
    'admin.domainCenter.certificates.fields.suggestionUnverified': '尚未验证，请先完成验证',
    'admin.domainCenter.certificates.fields.suggestionManualUnverified': '尚未预验证 — DNS-01 将确认域名所有权',
    'admin.domainCenter.certificates.fields.suggestionsLoading': '正在加载主机名...',
    'admin.domainCenter.certificates.fields.presentationMode': '验证方式',
    'admin.domainCenter.certificates.fields.presentationManaged': '自动（由云账号自动写入 DNS-01 记录）',
    'admin.domainCenter.certificates.fields.presentationManagedDesc':
      '控制面通过 DNS 云账号自动发布并撤回 TXT 记录，然后等待 CA 校验。',
    'admin.domainCenter.certificates.fields.presentationManual': '手动（自己到 DNS 服务商添加 TXT 记录）',
    'admin.domainCenter.certificates.fields.presentationManualDesc':
      '适用于 DNS 未接入云账号的主机名。提交后会给出记录，你添加完成后点此确认。',
    'admin.domainCenter.certificates.fields.validationHttp01Manual': 'HTTP-01 无法手动完成：边缘站点目录由平台写入。',
    'admin.domainCenter.certificates.fields.validationWildcard': '通配符证书始终使用 DNS-01 验证。',
    'admin.domainCenter.certificates.fields.validationModeForced': '由所选的验证方式决定。',
    'admin.domainCenter.certificates.fields.validationDisabled': '当前方式下不可用。',
    'admin.domainCenter.certificates.fields.providerAccountManual': '手动方式下不使用该账号，记录由你自己发布。',
    'admin.domainCenter.certificates.progress.title': '正在签发 {{name}}',
    'admin.domainCenter.certificates.progress.description': '正在向 CA 申请证书。此面板会一直跟踪，直到证书生效或失败。',
    'admin.domainCenter.certificates.progress.phase': '步骤',
    'admin.domainCenter.certificates.progress.phaseRequested': '已提交申请',
    'admin.domainCenter.certificates.progress.phaseWaiting': '等待证书颁发机构',
    'admin.domainCenter.certificates.progress.phaseAwaitingRecords': '等待你添加 DNS 记录',
    'admin.domainCenter.certificates.progress.phaseActive': '证书已生效',
    'admin.domainCenter.certificates.progress.phaseFailed': '签发失败',
    'admin.domainCenter.certificates.progress.attempt': '第 {{attempt}} / {{max}} 次检查',
    'admin.domainCenter.certificates.progress.paused': '标签页在后台时暂停轮询，返回后自动继续。',
    'admin.domainCenter.certificates.progress.exhausted':
      '检查 {{max}} 次后仍未生效。服务端仍会继续处理订单，请刷新列表查看最终状态。',
    'admin.domainCenter.certificates.progress.manualUnsupported':
      '手动验证需要控制面返回 DNS 记录，而当前控制台连接的是较旧的 API。证书已提交，请在列表中查看其状态。',
    'admin.domainCenter.certificates.manual.title': '请发布以下 DNS 记录',
    'admin.domainCenter.certificates.manual.description': '请在你的 DNS 服务商处按原样添加以下 TXT 记录，然后确认。生效可能需要几分钟。',
    'admin.domainCenter.certificates.manual.identifier': '主机名',
    'admin.domainCenter.certificates.manual.recordName': '记录名称',
    'admin.domainCenter.certificates.manual.relativeName': '主机记录（相对分区）',
    'admin.domainCenter.certificates.manual.recordType': '类型',
    'admin.domainCenter.certificates.manual.recordValue': '记录值',
    'admin.domainCenter.certificates.manual.expiresIn': '剩余 {{countdown}} 过期',
    'admin.domainCenter.certificates.manual.expired': '这些记录已过期。请在列表中重新发起证书以获取新的记录。',
    'admin.domainCenter.certificates.manual.copyValue': '复制记录值',
    'admin.domainCenter.certificates.manual.copied': '已复制',
    'admin.domainCenter.certificates.manual.copyFailed': '复制失败，请手动选中并复制',
    'admin.domainCenter.certificates.manual.copyAll': '复制全部记录',
    'admin.domainCenter.certificates.manual.nothingToDo': '该订单已放行校验，无需再次提交。',
    'admin.domainCenter.certificates.manual.verify': '我已添加，立即验证',
    'admin.domainCenter.certificates.manual.verifying': '正在验证...',
    'admin.domainCenter.certificates.manual.accepted': '已记录你的确认，证书颁发机构正在校验这些记录。',
    'admin.domainCenter.certificates.manual.notVisible': '解析服务器仍看不到该 TXT 记录：可能尚未生效或尚未发布。',
    'admin.domainCenter.certificates.manual.waiting': '证书颁发机构订单创建完成后，这里会显示验证记录。',
    'admin.domainCenter.certificates.manual.releasedWaiting': '记录已确认发布，正在等待证书颁发机构校验。',
    'admin.domainCenter.certificates.manual.statusPending': '待校验',
    'admin.domainCenter.certificates.manual.statusProcessing': '校验中',
    'admin.domainCenter.certificates.manual.statusValid': '已通过',
    'admin.domainCenter.certificates.manual.statusInvalid': '未通过',
    'admin.domainCenter.certificates.manual.validatedHint': '挑战已通过校验，点击“生成证书”完成签发。',
    'admin.domainCenter.certificates.result.title': '证书已签发',
    'admin.domainCenter.certificates.result.description': '{{name}} 已生效，并由部署引擎提供服务。',
    'admin.domainCenter.certificates.result.issuer': '签发机构',
    'admin.domainCenter.certificates.result.validity': '有效期',
    'admin.domainCenter.certificates.result.san': '覆盖名称',
    'admin.domainCenter.certificates.artifact.download': '下载证书 ZIP',
    'admin.domainCenter.certificates.artifact.downloading': '正在准备 ZIP…',
    'admin.domainCenter.certificates.artifact.downloaded': '证书 ZIP 已下载。',
    'admin.domainCenter.certificates.artifact.hint': 'ZIP 包含公开证书文件。私钥始终保存在密钥管理器中，不会随包下载。',
    'admin.domainCenter.certificates.artifact.errors.download': '证书 ZIP 下载失败',
    'admin.domainCenter.certificates.artifact.errors.invalidBase64': '服务端返回的归档内容无法解码。',
    'admin.domainCenter.certificates.artifact.errors.invalidMediaType': '服务端返回了非预期的归档类型。',
    'admin.domainCenter.certificates.artifact.errors.sizeMismatch': '下载的归档大小与服务端元数据不一致。',
    'admin.domainCenter.certificates.artifact.errors.checksumUnavailable': '当前浏览器不在安全上下文中，无法校验归档完整性。',
    'admin.domainCenter.certificates.artifact.errors.checksumMismatch': '下载的归档校验失败，已阻止保存。',
    'admin.domainCenter.certificates.artifact.errors.downloadUnsupported': '当前浏览器无法保存证书归档。',
    'admin.domainCenter.certificates.artifact.errors.invalidDownloadUrl': '控制面返回了本控制台拒绝打开的归档地址。',
    'admin.domainCenter.certificates.artifact.errors.unavailable': '当前 API 版本无法打包证书归档。',
    'admin.domainCenter.certificates.artifact.downloadedPacked': '证书 ZIP 已下载 — 由服务端从云盘证书库目录打包。',
    'admin.domainCenter.certificates.issue.title': '签发证书',
    'admin.domainCenter.certificates.issue.description':
      '一次只为一个域名签发。把系统生成的 TXT 记录添加到你的 DNS 服务商，然后生成证书 —— 无需配置 DNS 云账号。',
    'admin.domainCenter.certificates.issue.domainStep': '输入要签发的域名',
    'admin.domainCenter.certificates.issue.domainStepHint':
      '一张证书对应一个主机名。以 *. 开头表示通配符证书，通过 DNS-01 覆盖该域名的一级子域名；裸域名需要单独申请一张证书。',
    'admin.domainCenter.certificates.issue.domainLabel': '域名',
    'admin.domainCenter.certificates.issue.wildcardHint':
      '通配符：覆盖 {{apex}} 的所有一级子域名。不包含裸域名 {{apex}} 本身——如需裸域名，请单独申请证书。',
    'admin.domainCenter.certificates.issue.registered': '已注册：',
    'admin.domainCenter.certificates.issue.planIdentifier': '证书覆盖',
    'admin.domainCenter.certificates.issue.planName': '证书名称',
    'admin.domainCenter.certificates.issue.planMethod': '验证方式',
    'admin.domainCenter.certificates.issue.planMethodValue': 'DNS-01 —— 由你在 DNS 服务商处发布 TXT 记录',
    'admin.domainCenter.certificates.issue.advanced': '高级设置',
    'admin.domainCenter.certificates.issue.accountsAutomatic': '自动（按当前调用者选择）',
    'admin.domainCenter.certificates.issue.accountsLoading': '正在读取 CA 账号…',
    'admin.domainCenter.certificates.issue.accountsMissing':
      '该颁发机构下还没有可用账号。完成登记前，证书签发会被拒绝。',
    'admin.domainCenter.certificates.issue.accountsUnavailable': 'CA 账号读取失败',
    'admin.domainCenter.certificates.issue.startOver': '改为签发其他域名',
    'admin.domainCenter.certificates.authorize.action': '获取 TXT 授权信息',
    'admin.domainCenter.certificates.authorize.created':
      '已为 {{domain}} 创建订单。下方 TXT 记录就是 CA 将要校验的授权凭据。',
    'admin.domainCenter.certificates.authorize.title': 'TXT 授权信息',
    'admin.domainCenter.certificates.authorize.hint':
      '请按原样在 DNS 服务商处添加记录，先点“校验解析”确认已生效，再点“生成证书”。校验是只读的，DNS 传播期间可以反复点击。',
    'admin.domainCenter.certificates.authorize.refresh': '刷新',
    'admin.domainCenter.certificates.authorize.check': '校验解析',
    'admin.domainCenter.certificates.authorize.checking': '正在校验解析…',
    'admin.domainCenter.certificates.authorize.checkFailed': '解析校验未能完成，请稍后重试。',
    'admin.domainCenter.certificates.authorize.checkAllVisible':
      '解析校验通过：全部 TXT 值均已生效，可以生成证书。',
    'admin.domainCenter.certificates.authorize.checkAllVisibleDetail':
      '已校验 {{count}} 条 TXT 值（{{time}}）。',
    'admin.domainCenter.certificates.authorize.checkMissing':
      '解析校验未找到 {{total}} 条中的 {{count}} 条 TXT 值。DNS 可能仍在传播，请几分钟后再试。',
    'admin.domainCenter.certificates.authorize.blockedReleased':
      '已放行校验，正在等待证书颁发机构检查 TXT 记录。',
    'admin.domainCenter.certificates.authorize.orderFailed':
      '该订单已失败：{{code}}。请为该域名重新创建订单。',
    'admin.domainCenter.certificates.authorize.blockedExpired':
      'TXT 记录已过期，请为该域名重新创建订单。',
    'admin.domainCenter.certificates.authorize.blockedInvalid':
      '挑战已被拒绝，请为该域名重新创建订单。',
    'admin.domainCenter.certificates.authorize.blockedPreparing':
      '正在准备挑战……TXT 记录就绪后“生成证书”按钮会自动可用。',
    'admin.domainCenter.certificates.authorize.sharedRecordHint':
      '泛域名证书同时覆盖“{{wildcard}}”与“{{apex}}”。两条 TXT 值使用同一个记录名“{{recordName}}”，必须同时存在——这是同一条 DNS 记录的两个值，不是重复。',
    'admin.domainCenter.certificates.authorize.preparing': '正在准备挑战… 订单建好后记录会出现在这里（通常只需几秒）。',
    'admin.domainCenter.certificates.authorize.noAccount':
      '暂时无法生成 TXT 记录：当前账号还没有证书颁发机构账号。请先添加，然后点击“刷新”——订单提交后记录会出现在这里。',
    'admin.domainCenter.certificates.authorize.noOrder':
      '该证书还没有订单，因此没有对应的记录。请先重新申请订单，再点击“刷新”。',
    'admin.domainCenter.certificates.authorize.unavailable': '当前 API 版本无法读取 TXT 授权信息。',
    'admin.domainCenter.certificates.authorize.pendingHint':
      '已发布？点击“生成证书”。若记录尚未生效，平台会在请求 CA 之前提示你。',
    'admin.domainCenter.certificates.authorize.issue': '生成证书',
    'admin.domainCenter.certificates.authorize.releasing': '正在放行校验…',
    'admin.domainCenter.certificates.authorize.released': '已放行校验，证书颁发机构正在校验你的 TXT 记录。',
    'admin.domainCenter.certificates.authorize.releaseFailed': '解析服务器仍看不到该记录，可能需要再等几分钟。',
    'admin.domainCenter.certificates.authorize.copyName': '复制域名解析名称',
    'admin.domainCenter.certificates.authorize.copyRelativeName': '复制主机记录',
    'admin.domainCenter.certificates.authorize.copyValue': '复制域名解析值',
    'admin.domainCenter.certificates.manual.expiredAction': '重新发起订单',
    'admin.domainCenter.certificates.manual.expiredBadge': '已过期',
    'admin.domainCenter.certificates.result.failedTitle': '{{name}} 签发失败',
    'admin.domainCenter.certificates.result.failedDescription':
      '订单在 CA 接受之前中止。新订单会生成新的 TXT 记录，请发布新值，不要沿用旧值。',
    'admin.domainCenter.certificates.result.retryWithSameDomain': '为该域名重新发起订单',
    'admin.domainCenter.certificates.result.issueAnother': '继续签发其他域名',
    'admin.domainCenter.certificates.result.downloadHint':
      'ZIP 由服务端从云盘证书库目录压缩生成，保留原始目录结构。',
    'admin.domainCenter.certificates.archive.title': '归档',
    'admin.domainCenter.certificates.archive.archived': '已归档到云盘',
    'admin.domainCenter.certificates.archive.archivedNoLocation':
      '已归档到云盘；当前 API 版本未返回归档位置。',
    'admin.domainCenter.certificates.archive.open': '打开云盘空间',
    'admin.domainCenter.certificates.archive.openHint': '打开存放该证书的云盘空间',
    'admin.domainCenter.certificates.archive.storing': '正在归档到云盘...',
    'admin.domainCenter.certificates.archive.pending': '已加入归档队列',
    'admin.domainCenter.certificates.archive.failed': '归档到云盘失败',
    'admin.domainCenter.certificates.archive.failedDesc': '证书本身有效且正在使用，仅缺少云盘归档副本。',
    'admin.domainCenter.certificates.archive.retry': '重试归档',
    'admin.domainCenter.certificates.archive.retrying': '正在重试...',
    'admin.domainCenter.certificates.archive.retryQueued': '已重新排队归档。',
    'admin.domainCenter.certificates.archive.skipped': '当前部署已关闭归档。',
    'admin.domainCenter.certificates.archive.unknown': '当前 API 版本未返回归档状态。',
    'admin.domainCenter.certificates.archive.loading': '正在读取归档状态...',
    'admin.domainCenter.certificates.archive.errors.retry': '归档重试排队失败',
    'admin.domainCenter.certificates.dialog.progressTitle': '正在签发证书',
    'admin.domainCenter.certificates.dialog.actions.hide': '转到后台继续',
    'admin.domainCenter.certificates.dialog.actions.done': '完成',
    'admin.domainCenter.certificates.history.title': '续期历史',
    'admin.domainCenter.certificates.history.description': '替换 {{name}} 的每一次尝试，并记录交接的有效期窗口，便于审计连续覆盖。',
    'admin.domainCenter.certificates.history.attempt': '尝试',
    'admin.domainCenter.certificates.history.trigger': '触发方式',
    'admin.domainCenter.certificates.history.status': '状态',
    'admin.domainCenter.certificates.history.previousWindow': '原有效期',
    'admin.domainCenter.certificates.history.newWindow': '新有效期',
    'admin.domainCenter.certificates.history.finishedAt': '完成时间',
    'admin.domainCenter.certificates.history.loading': '正在加载历史...',
    'admin.domainCenter.certificates.history.loadError': '续期历史加载失败',
    'admin.domainCenter.certificates.history.empty': '尚未尝试续期',
    'admin.domainCenter.certificates.history.emptyDesc': '首次续期后会在此产生审计记录。',
    'admin.domainCenter.certificates.history.manual': '手动',
    'admin.domainCenter.certificates.history.scheduled': '计划',
    'admin.domainCenter.certificates.history.attemptPlanned': '已计划',
    'admin.domainCenter.certificates.history.attemptOrdered': '已下单',
    'admin.domainCenter.certificates.history.attemptSucceeded': '成功',
    'admin.domainCenter.certificates.history.attemptFailed': '失败',
    'admin.domainCenter.certificates.history.attemptSkipped': '已跳过',
    'admin.domainCenter.certificates.history.attemptCancelled': '已取消',

  },
};
