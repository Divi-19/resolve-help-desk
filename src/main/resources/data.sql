INSERT INTO tickets (id, requester, email, subject, description, priority, status, created_at) VALUES
(1006, 'Priya Sharma', 'priya@example.com', 'Invoice download fails', 'The PDF download returns an error when I open the November invoice. Could you send a fresh copy?', 'HIGH', 'OPEN', now() - interval '23 minutes'),
(1005, 'Arjun Mehta', 'arjun@example.com', 'Unable to reset account password', 'I requested a password reset twice, but the email has not arrived.', 'HIGH', 'IN_PROGRESS', now() - interval '2 hours'),
(1004, 'Neha Patel', 'neha@example.com', 'Add a teammate to our workspace', 'Could you confirm how to invite a teammate with read-only access?', 'MEDIUM', 'OPEN', now() - interval '5 hours'),
(1003, 'Rohan Desai', 'rohan@example.com', 'Export report shows duplicate rows', 'The monthly activity CSV includes repeated entries for two customers.', 'MEDIUM', 'IN_PROGRESS', now() - interval '1 day'),
(1002, 'Isha Rao', 'isha@example.com', 'Update company billing address', 'Please update the billing address for our next invoice.', 'LOW', 'RESOLVED', now() - interval '2 days'),
(1001, 'Kabir Khan', 'kabir@example.com', 'Where can I find my API key?', 'I am setting up our integration and need help finding the API credentials page.', 'LOW', 'OPEN', now() - interval '3 days')
ON CONFLICT (id) DO NOTHING;
