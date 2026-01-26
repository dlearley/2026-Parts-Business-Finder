import re

def validate_email_format(emails):
    """Validate list of emails against a regex."""
    regex = r'^[a-z0-9]+[\._]?[a-z0-9]+[@]\w+[.]\w+$'
    invalid = [email for email in emails if not re.match(regex, email)]
    return invalid

def check_orphaned_records(child_table, parent_ids):
    """Check if any child record has a non-existent parent_id."""
    orphans = [record['id'] for record in child_table if record['parent_id'] not in parent_ids]
    return orphans

if __name__ == "__main__":
    # Example validation
    test_emails = ["valid@example.com", "invalid-email", "test.user@domain.co"]
    invalid_emails = validate_email_format(test_emails)
    print(f"Invalid emails found: {invalid_emails}")
    
    # Example orphan check
    orders = [1, 2, 3]
    order_items = [
        {'id': 101, 'parent_id': 1},
        {'id': 102, 'parent_id': 2},
        {'id': 103, 'parent_id': 4} # Orphan
    ]
    orphans = check_orphaned_records(order_items, orders)
    print(f"Orphaned order items: {orphans}")
