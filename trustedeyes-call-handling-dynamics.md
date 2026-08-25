# TrustedEyes Call-Handling Dynamics

## 1. Purpose

This document defines the expected behaviour of volunteer assistance calls in TrustedEyes. It focuses on matching an assistance user—typically a blind or low-vision user—with one available volunteer while preventing duplicate call acceptance, stale notifications, unauthorized room access, and inconsistent call states.

The central rule is:

> One assistance request may notify several volunteers, but it can have only one server-assigned volunteer and one active assistance call.

The backend must remain the authoritative source for request, volunteer-assignment, and call status. Mobile applications must never independently decide which volunteer won a simultaneous acceptance race.

## 2. Main Participants

- **Assistance user:** The blind or low-vision user requesting help.
- **Invited volunteer:** An available volunteer who receives the assistance request.
- **Assigned volunteer:** The single volunteer whose acceptance is confirmed by the backend.
- **TrustedEyes backend:** Manages matching, assignment, call state, authorization, notification cancellation, and recovery.
- **Video service:** Provides the managed video room and media transport after the backend authorizes the two participants.
- **Notification service:** Delivers incoming request, cancellation, expiry, and status notifications.

## 3. Recommended Request Lifecycle

Each assistance request should have a unique ID and move through controlled states.

```text
CREATED
   ↓
SEARCHING
   ↓
CLAIMED
   ↓
CONNECTING
   ↓
ACTIVE
   ↓
COMPLETED
```

Alternative terminal or recovery states include:

- `CANCELLED_BY_USER`
- `EXPIRED`
- `NO_VOLUNTEER_AVAILABLE`
- `VOLUNTEER_FAILED_TO_JOIN`
- `CONNECTION_FAILED`
- `REOPENED`
- `FAILED`

### State meanings

| State | Meaning |
|---|---|
| `CREATED` | The backend has created the request but matching has not started. |
| `SEARCHING` | Suitable volunteers are being notified. |
| `CLAIMED` | One volunteer has been assigned by the backend. |
| `CONNECTING` | The assistance user and assigned volunteer are joining the call. |
| `ACTIVE` | Both authorized participants are in the call. |
| `COMPLETED` | The call ended normally. |
| `CANCELLED_BY_USER` | The assistance user cancelled before or during connection. |
| `EXPIRED` | The request exceeded its permitted response time. |
| `NO_VOLUNTEER_AVAILABLE` | No suitable volunteer accepted the request. |
| `VOLUNTEER_FAILED_TO_JOIN` | The assigned volunteer did not connect within the allowed period. |
| `REOPENED` | Matching resumed after an assigned volunteer failed or withdrew. |
| `FAILED` | The request ended because of an unrecoverable system error. |

## 4. Volunteer Matching Flow

1. The assistance user starts a volunteer request.
2. The backend creates a unique request in the `SEARCHING` state.
3. The backend selects suitable volunteers using availability, language, block lists, recent activity, and other matching rules.
4. The notification service sends an incoming assistance notification to the selected volunteers.
5. Each volunteer may accept, decline, ignore, or miss the request.
6. When a volunteer taps **Accept**, the application sends the request ID to the backend.
7. The backend atomically assigns the first eligible acceptance it successfully processes.
8. The winning volunteer becomes the assigned volunteer and the request changes to `CLAIMED`.
9. The backend stops or invalidates all remaining incoming-call notifications.
10. Only the assistance user and assigned volunteer receive short-lived credentials for the video room.

## 5. Simultaneous Acceptance Rule

Two or more volunteers may tap **Accept** at nearly the same time. This must be treated as an expected production event, not an unlikely edge case. Because one request is deliberately sent to several volunteers, simultaneous or near-simultaneous acceptance will eventually occur as usage grows.

The system must therefore guarantee that only one acceptance can change the request from `SEARCHING` to `CLAIMED`. The intended certainty is not that simultaneous acceptance will always occur, but that **whenever it occurs, the outcome is deterministic and safe**:

- Exactly one eligible volunteer is assigned.
- No more than one volunteer receives valid call access.
- Every other acceptance receives an unambiguous rejection.
- All other ringing alerts are stopped or invalidated.
- The assistance user is connected to only the assigned volunteer.

The winner is the first eligible acceptance successfully committed by the backend. The system must not use:

- The timestamp displayed on a volunteer's phone.
- The order in which volunteers say they tapped.
- Client clocks, because they may not be synchronized.
- A decision made only in the mobile application.

### Required backend condition

Conceptually, the assignment should resemble:

```sql
UPDATE assistance_requests
SET status = 'CLAIMED',
    assigned_volunteer_id = :volunteer_id,
    claimed_at = CURRENT_TIMESTAMP
WHERE id = :request_id
  AND status = 'SEARCHING'
  AND assigned_volunteer_id IS NULL;
```

Only the request that updates one row succeeds. All later acceptances must be rejected as already claimed.

Depending on the backend and database, this can be implemented using:

- A conditional atomic update.
- A database transaction with row-level locking.
- Optimistic concurrency control.
- A distributed lock where multiple backend instances require one.

The database assignment must remain the final source of truth.

### 5.1 How to guarantee the outcome

The implementation must enforce the one-volunteer rule at the database level, not merely through application checks.

Use all of the following safeguards:

1. **Atomic state transition:** Change the request from `SEARCHING` to `CLAIMED` only when it is still unassigned.
2. **Database constraint:** Where possible, enforce that one request cannot have more than one active assignment.
3. **Transaction boundary:** Commit the assigned volunteer and claimed status together so that partial assignment cannot occur.
4. **Idempotency key:** Treat duplicate Accept requests from the same device or volunteer as one operation.
5. **Server-generated ordering:** Use the database commit result, not device timestamps, to determine the winner.
6. **Post-acceptance validation:** Generate a video-room token only after the assignment transaction succeeds.
7. **Authoritative recheck:** Validate the request status whenever a notification is opened or an Accept action is submitted.
8. **Event deduplication:** Process repeated cancellation, assignment, and provider events without changing the final result.

### 5.2 Certainty levels

| Behaviour | Required level |
|---|---|
| Simultaneous acceptance may happen | Expected as the user base grows |
| Only one volunteer is assigned | Guaranteed by the backend and database |
| Losing volunteers receive immediate feedback | Best effort in real time, guaranteed on their next backend check |
| A delivered system notification disappears instantly | Not guaranteed by every mobile operating system |
| A stale notification can start the call | Must be impossible after backend validation |
| A losing volunteer can obtain a valid room token | Must be impossible |

This distinction is important: notification removal can be delayed by the device or network, but assignment correctness must never depend on notification delivery. Even if a losing volunteer continues seeing an old notification, opening or accepting it must return `ALREADY_CLAIMED` and must not provide room access.

### 5.3 Failure-safe behaviour

If the assignment transaction succeeds but a cancellation event fails to reach some volunteers:

- Keep the successful assignment unchanged.
- Retry the cancellation event where appropriate.
- Mark all other invitations as closed or superseded in the backend.
- Reject every later acceptance using the current database state.
- Let clients remove stale alerts during their next synchronization.

If the winning volunteer fails to receive the acceptance response after the transaction commits, a retry with the same idempotency key should return the existing successful assignment instead of assigning another volunteer.

## 6. Acceptance Responses

### Winning volunteer

```json
{
  "accepted": true,
  "requestId": "request-456",
  "requestStatus": "CLAIMED",
  "assignedVolunteerId": "volunteer-123",
  "callToken": "short-lived-token"
}
```

### Volunteer who accepted too late

```json
{
  "accepted": false,
  "requestId": "request-456",
  "reason": "ALREADY_CLAIMED",
  "message": "Another volunteer has already accepted this assistance request."
}
```

The losing volunteer's application should immediately stop ringing, close the incoming-call interface, and provide a brief, accessible message.

## 7. Notification Cancellation

When one volunteer is assigned, the system must stop the call alert for all other volunteers.

Use both of the following mechanisms:

### 7.1 Real-time cancellation

If a volunteer's application is open or connected, send a real-time event such as:

```json
{
  "event": "ASSISTANCE_REQUEST_CLAIMED",
  "requestId": "request-456"
}
```

The receiving application should:

- Stop its ringtone and vibration.
- Dismiss the incoming-call screen or modal.
- Remove the request from the active request list.
- Announce that another volunteer has provided assistance.

### 7.2 Push cancellation or invalidation

If the application is backgrounded or terminated, send a cancellation or status-update push. Where the operating system supports notification replacement, grouping, or cancellation identifiers, use the request ID as the notification identifier.

A push notification that has already reached a phone cannot always be physically removed. Therefore, every notification must be treated as a prompt to recheck the backend—not as proof that the request remains available.

### Notification rules

- Give each request notification a short expiry time.
- Include the unique request ID in every related event.
- Do not include reusable video-room credentials in the push payload.
- Recheck the current request state whenever a notification is opened.
- Recheck the state again when the volunteer taps **Accept**.
- If the request is no longer available, do not open the live-call screen.
- Remove or mark expired requests in the application's local notification store.

## 8. Required Scenario Handling

| Scenario | Required behaviour |
|---|---|
| One volunteer accepts | Assign the volunteer and stop ringing everyone else. |
| Two volunteers accept simultaneously | Atomically assign the first backend-confirmed acceptance. |
| A losing volunteer has the app open | Stop ringing, dismiss the request, and announce that help has been found. |
| A losing volunteer taps an old notification | Show that the request is no longer available. |
| A volunteer taps Accept repeatedly | Treat repeated requests as the same operation without duplicate assignment. |
| The assistance user cancels while searching | Close the request and stop all volunteer notifications. |
| The assistance user cancels while connecting | Invalidate unused room credentials and notify the assigned volunteer. |
| The assigned volunteer declines after accepting | Release the assignment and safely resume matching when appropriate. |
| The assigned volunteer never joins | Wait for a short grace period, invalidate their token, and reopen matching. |
| The assistance user never joins | Notify the assigned volunteer, expire the connection attempt, and close or recover the request. |
| No volunteer accepts | Expand the matching pool, offer retry, offer AI assistance, or close the request gracefully. |
| The call temporarily disconnects | Attempt reconnection before treating the call as ended. |
| The call cannot reconnect | End the call clearly and offer rematching or AI assistance. |
| A participant restarts the application | Restore the authoritative call state from the backend. |
| The same volunteer uses multiple devices | Synchronize request state and prevent multiple independent acceptances or sessions. |
| An unauthorized user obtains a room name | Deny access because they do not have a valid participant token. |

## 9. Volunteer Join Timeout and Rematching

An accepted request must not remain locked indefinitely.

Recommended behaviour:

1. After assignment, start a short join timer.
2. Show the assistance user that a volunteer was found and is connecting.
3. If the assigned volunteer joins within the grace period, continue to the call.
4. If the volunteer does not join, mark the assignment as failed.
5. Invalidate any issued credentials where supported.
6. Move the request to `REOPENED` or back to `SEARCHING`.
7. Notify a new matching group or the remaining suitable volunteers.
8. Inform the assistance user through speech and screen-reader feedback that another volunteer is being found.

Avoid immediately rematching because of a brief connection delay. The grace period should account for slower mobile networks and lower-end devices.

## 10. Call-Room Security

- Generate room tokens only on the backend.
- Never embed video-service secrets in the React Native application.
- Use short-lived, participant-specific tokens.
- Bind each token to the request, room, participant identity, and role.
- Issue tokens only after the backend confirms the assignment.
- Allow only the assistance user and assigned volunteer into a one-to-one room.
- Prevent losing volunteers from obtaining or reusing room credentials.
- Expire or revoke credentials after cancellation, reassignment, or call completion where supported.
- Validate webhook events from the video provider before updating call records.
- Do not expose phone numbers, exact locations, or unnecessary profile details inside the room.

## 11. Idempotency and Duplicate Events

Mobile networks may retry requests, and users may tap buttons more than once. The backend must safely handle duplicate actions.

Recommended rules:

- Use an idempotency key for each volunteer acceptance attempt.
- Repeated acceptance from the already assigned volunteer should return the existing successful assignment.
- Repeated acceptance from a losing volunteer should continue returning `ALREADY_CLAIMED`.
- Repeated cancellation should not produce errors or reopen the request.
- Process duplicate provider webhooks without creating duplicate history entries.
- Store timestamps and state transitions for auditing and debugging.

## 12. Connectivity and Call Recovery

The system must distinguish among:

- Temporary network interruption.
- Application backgrounding.
- Application termination.
- Intentional call ending.
- Video-provider failure.
- Device permission failure.

During a temporary interruption:

- Keep the call state recoverable for a limited period.
- Attempt reconnection automatically.
- Announce “Connection interrupted. Reconnecting.”
- Avoid immediately matching another volunteer.
- Restore audio first if video cannot recover.
- Offer an audio-only fallback on poor networks.

After the recovery period expires:

- End the active session cleanly.
- Mark the correct call outcome.
- Inform both participants.
- Offer the assistance user another volunteer request or AI assistance.

## 13. Language-Aware Matching

Matching should prioritize volunteers who speak the assistance user's selected language.

Suggested order:

1. Available volunteers fluent in the preferred language.
2. Available volunteers with a supported secondary language.
3. Volunteers who can communicate through automatic translation.
4. A wider matching pool if the assistance user agrees.

The interface should clearly announce when translation will be used. Translation availability should not be presented as guaranteed if the required speech or language service is unavailable.

## 14. Volunteer Availability

Notify only volunteers who are reasonably likely to answer.

Availability checks may include:

- Volunteer has explicitly marked themselves available.
- Application was recently active or has a valid push token.
- Volunteer is not already handling another call.
- Volunteer has not exceeded request or workload limits.
- Volunteer is not blocked by the assistance user.
- Assistance user is not blocked by the volunteer.
- Volunteer meets language or matching requirements.

Temporarily change the assigned volunteer's state to busy so they do not receive other assistance requests during the call.

## 15. Accessibility Feedback

Every important state change must be communicated without relying only on visuals.

Provide screen-reader, text-to-speech, sound, and haptic feedback where appropriate for:

- “Searching for an available volunteer.”
- “A volunteer has been found.”
- “Connecting to the volunteer.”
- “The volunteer could not connect. Finding another volunteer.”
- “Your connection is weak.”
- “Connection interrupted. Reconnecting.”
- “The call has ended.”
- “No volunteer is currently available.”
- “Another volunteer has already accepted this request.”
- “The assistance request was cancelled.”

Avoid continuous or overlapping announcements. When a request is claimed, cancellation feedback on losing volunteer devices should replace the incoming request announcement and stop ringing immediately.

## 16. Privacy, Trust, and Safety

- Show only the information required to provide assistance.
- Avoid sharing direct phone numbers or personal contact details.
- Ask for explicit consent before sharing a precise location.
- Do not record calls by default.
- Clearly disclose any recording or transcription before it starts.
- Allow either party to report inappropriate behaviour.
- Allow users to block each other from future matching.
- Preserve evidence required for safety review without unnecessarily retaining sensitive video.
- Rate-limit repeated or abusive requests.
- Detect volunteers who repeatedly accept but fail to join.
- Detect assistance users who repeatedly place false requests.
- Keep emergency assistance clearly separated from normal volunteer help.
- State that TrustedEyes is not a replacement for emergency services.

## 17. Matching Failure Strategy

If nobody initially accepts:

1. Continue searching for a defined period.
2. Notify a wider group of eligible volunteers.
3. Consider volunteers with translation support.
4. Inform the assistance user that the search is continuing.
5. Offer a retry after the request expires.
6. Offer TrustedEyes AI where appropriate.
7. Offer a trusted contact for urgent personal assistance.

Do not show a false estimated wait time unless there is sufficient historical data to calculate it reliably.

## 18. Call Completion

When either authorized participant ends the call:

- Stop media for both participants.
- Change the request to `COMPLETED` or the appropriate terminal state.
- Record who ended the call and when.
- Invalidate active credentials.
- Change the volunteer back to available only when appropriate.
- Show accessible call-ended feedback.
- Provide optional rating, feedback, report, or block actions.
- Avoid automatically revealing one participant's feedback to the other.

If both participants send an end-call event, process the operation idempotently and retain only one final completion transition.

## 19. Suggested Backend Records

An assistance request may store:

- Request ID.
- Assistance user ID.
- Assigned volunteer ID.
- Current status.
- Preferred language.
- Request category or summary.
- Created, claimed, connecting, active, and completed timestamps.
- Matching attempt number.
- Room identifier.
- Cancellation or failure reason.
- Version number for optimistic concurrency.

A volunteer invitation may store:

- Invitation ID.
- Request ID.
- Volunteer ID.
- Notification status.
- Sent timestamp.
- Opened timestamp.
- Response and response timestamp.
- Expiry timestamp.

A call-session record may store:

- Session ID.
- Request ID.
- Authorized participant IDs.
- Provider room ID.
- Join and leave timestamps.
- Connection outcome.
- Ended-by participant.
- Quality summary.
- Reconnection count.
- Final result.

## 20. Minimum Acceptance Tests

Before releasing volunteer calls, test at least the following:

1. One volunteer accepts normally.
2. Two volunteers accept within the same second.
3. Ten or more volunteers attempt to accept simultaneously.
4. A losing volunteer opens a stale notification.
5. The winning volunteer taps Accept repeatedly.
6. The assistance user cancels while volunteers are ringing.
7. The winning volunteer accepts but never joins.
8. The winning volunteer loses the network while connecting.
9. The call disconnects and reconnects successfully.
10. The call fails and rematching starts.
11. One volunteer receives the request on multiple devices.
12. The app is backgrounded, terminated, and reopened during each major state.
13. A user attempts to enter the room without authorization.
14. Push cancellation is delayed or never delivered.
15. Real-time cancellation arrives before or after the acceptance response.
16. The database or notification service temporarily fails.
17. Long translated messages display without clipping.
18. Screen readers announce all important state transitions correctly.
19. Slow Android devices join within the allowed grace period.
20. Calls recover or fall back appropriately on weak mobile data.

## 21. Final Implementation Principle

All applications should render the state confirmed by the backend. Real-time events and push notifications improve responsiveness, but they do not replace authoritative state validation.

The final invariant is:

```text
For every assistance request:
assigned_volunteer_count <= 1
active_call_count <= 1
```

This invariant must remain true even when acceptances, cancellations, reconnections, duplicate taps, push notifications, and backend requests occur concurrently.
