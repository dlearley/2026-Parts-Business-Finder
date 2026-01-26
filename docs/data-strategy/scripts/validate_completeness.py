import json

def validate_completeness(source_counts, target_counts):
    """Compare record counts between source and target systems."""
    print("Running Completeness Validation...")
    errors = 0
    for entity, source_count in source_counts.items():
        target_count = target_counts.get(entity, 0)
        if source_count != target_count:
            print(f"Mismatch for {entity}: Source={source_count}, Target={target_count}")
            errors += 1
        else:
            print(f"Match for {entity}: {source_count} records.")
    return errors == 0

if __name__ == "__main__":
    # Example data
    source = {"users": 50000, "products": 10000, "orders": 500000}
    target = {"users": 50000, "products": 10000, "orders": 499990} # Simulation of a missing 10 orders
    
    success = validate_completeness(source, target)
    if not success:
        print("Validation Failed!")
    else:
        print("Validation Succeeded!")
