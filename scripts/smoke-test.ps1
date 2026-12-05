param([string]$BaseUrl = 'http://127.0.0.1:8080')
$ErrorActionPreference = 'Stop'

function Assert-Condition($Condition, $Message) {
    if (-not $Condition) { throw $Message }
}

function Send-Json($Method, $Path, $Payload) {
    Invoke-RestMethod -Method $Method -Uri ($BaseUrl + $Path) -ContentType 'application/json' -Body ($Payload | ConvertTo-Json)
}

$api = '/api/tickets'
$subject = 'Smoke test ' + [guid]::NewGuid().ToString('N')
$ticket = Send-Json 'POST' $api @{
    requester = 'Demo Tester'
    email = 'demo@example.com'
    subject = $subject
    description = 'Verify the complete ticket workflow.'
    priority = 'HIGH'
}
Assert-Condition ($ticket.status -eq 'OPEN') 'The ticket should start open.'

$filtered = Invoke-RestMethod -Uri "$BaseUrl${api}?q=$subject&priority=HIGH&status=OPEN&size=1"
Assert-Condition ($filtered.total -eq 1 -and $filtered.items[0].id -eq $ticket.id) 'Search and filtering should return the new ticket.'
$next = Invoke-RestMethod -Uri "$BaseUrl${api}?q=$subject&page=1&size=1"
Assert-Condition ($next.total -eq 1 -and $next.items.Count -eq 0) 'Pagination should preserve the total.'

$path = "$api/$($ticket.id)"
$updated = Send-Json 'PATCH' "$path/status" @{ status = 'RESOLVED' }
Assert-Condition ($updated.status -eq 'RESOLVED') 'The endpoint should return the updated status.'
$comment = Send-Json 'POST' "$path/comments" @{ author = 'Support'; body = 'The issue is resolved.' }
$detail = Invoke-RestMethod -Uri "$BaseUrl$path"
Assert-Condition ($detail.ticket.status -eq 'RESOLVED' -and $detail.comments[0].id -eq $comment.id) 'The detail should include the saved status and comment.'

try {
    Send-Json 'POST' $api @{ subject = '' } | Out-Null
    throw 'An invalid submission unexpectedly succeeded.'
} catch {
    if ([int]$_.Exception.Response.StatusCode -ne 400) { throw }
}

$docs = Invoke-RestMethod -Uri "$BaseUrl/v3/api-docs"
Assert-Condition ($null -ne $docs.paths.'/api/tickets') 'OpenAPI should document the ticket API.'
Write-Output "Passed creation, search, filters, pagination, status, reply, validation, and OpenAPI checks. Ticket #$($ticket.id)."
