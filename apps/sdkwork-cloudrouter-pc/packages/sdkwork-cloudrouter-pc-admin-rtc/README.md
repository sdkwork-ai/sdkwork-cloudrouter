# @sdkwork/cloudrouter-pc-admin-rtc

Cloud Router admin integration for the shared RTC admin center
(`@sdkwork/rtc-pc-admin-core`, mounted under `/admin/rtc/*`).

## Room test calls

The room detail surface (`/admin/rtc/rooms/:roomId`) offers a **Test Call**
panel:

- **Open room on PC** opens the adaptive RTC PC application route
  `#/rtc/rooms/:roomId?participantId=pc-<roomId>&peerParticipantId=mobile-<roomId>`.
- **Mobile QR** encodes the same route with
  `participantId=mobile-<roomId>&autoJoin=1`. Scanning it on a phone lands on the
  RTC H5 renderer served by the same adaptive RTC application origin.

The RTC PC/H5 application owns the media runtime (`@sdkwork/rtc-sdk`) and app
API calls (`@sdkwork/rtc-app-sdk`); Cloud Router only links to it. Configure the
RTC application origin with one of these runtime/build env keys:

- `VITE_SDKWORK_RTC_APPLICATION_PUBLIC_HTTP_URL` (shared adaptive origin,
  preferred)
- `VITE_SDKWORK_RTC_PC_APPLICATION_PUBLIC_HTTP_URL`
- `VITE_SDKWORK_RTC_H5_APPLICATION_PUBLIC_HTTP_URL`

When none is configured during `vite dev`, the service falls back to the sibling
`sdkwork-rtc` standalone web dev ingress at `http://<current-host>:4949`.
