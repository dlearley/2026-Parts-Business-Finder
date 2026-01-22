#!/usr/bin/env python3
"""
Check cost allocation tags compliance for Terraform and infrastructure files
"""

import argparse
import json
import os
import re
import sys
import yaml
from pathlib import Path


class CostTagChecker:
    """Check for cost allocation tag compliance"""

    def __init__(self, config_path: str):
        """Initialize checker with config"""
        with open(config_path, 'r') as f:
            self.config = json.load(f)
        self.mandatory_tags = self.config['mandatoryTags']
        self.issues = []
        self.resource_count = 0

    def check_directory(self, path: str):
        """Check all files in directory"""
        if not os.path.exists(path):
            print(f"Path {path} does not exist, skipping...")
            return True

        compliant = True
        for root, dirs, files in os.walk(path):
            # Skip hidden directories
            dirs[:] = [d for d in dirs if not d.startswith('.')]

            for file in files:
                file_path = os.path.join(root, file)
                if self._should_check_file(file_path):
                    if not self._check_file(file_path):
                        compliant = False

        return compliant

    def check_terraform_file(self, file_path: str):
        """Check Terraform file for cost tags"""
        with open(file_path, 'r') as f:
            content = f.read()

        # Find resource blocks
        resource_pattern = r'resource\s+"(\w+)"\s+"([^"]+)"\s*\{([^}]+)\}'
        resources = re.finditer(resource_pattern, content, re.MULTILINE | re.DOTALL)

        compliant = True
        for match in resources:
            resource_type = match.group(1)
            resource_name = match.group(2)
            resource_body = match.group(3)

            # Check if resource needs tags
            if self._resource_needs_tags(resource_type):
                self.resource_count += 1
                tags = self._extract_terraform_tags(resource_body)

                if not self._validate_tags(resource_type, resource_name, tags, file_path):
                    compliant = False

        return compliant

    def check_yaml_file(self, file_path: str):
        """Check YAML file (e.g., Kubernetes manifests) for cost tags"""
        with open(file_path, 'r') as f:
            try:
                content = yaml.safe_load(f)
            except yaml.YAMLError:
                return True  # Skip invalid YAML

        # Check for Kubernetes resources
        if isinstance(content, dict) and 'metadata' in content:
            annotations = content['metadata'].get('annotations', {})

            if not self._validate_tags(
                'yaml-resource',
                content['metadata'].get('name', 'unknown'),
                annotations,
                file_path,
                prefix='cost-tag-'
            ):
                return False

        return True

    def _should_check_file(self, file_path: str) -> bool:
        """Determine if file should be checked"""
        ext = os.path.splitext(file_path)[1].lower()
        return ext in ['.tf', '.yaml', '.yml']

    def _check_file(self, file_path: str) -> bool:
        """Check single file for tag compliance"""
        ext = os.path.splitext(file_path)[1].lower()

        if ext == '.tf':
            return self.check_terraform_file(file_path)
        elif ext in ['.yaml', '.yml']:
            return self.check_yaml_file(file_path)

        return True

    def _resource_needs_tags(self, resource_type: str) -> bool:
        """Determine if resource type needs cost tags"""
        taggable_resources = [
            'aws_instance',
            'aws_db_instance',
            'aws_ebs_volume',
            'aws_s3_bucket',
            'aws_lambda_function',
            'aws_nat_gateway',
            'aws_lb',
            'aws_elb',
            'aws_kubernetes_cluster',
            'aws_eks_cluster',
            'aws_rds_cluster'
        ]

        return resource_type in taggable_resources

    def _extract_terraform_tags(self, resource_body: str) -> dict:
        """Extract tags from Terraform resource body"""
        tags = {}

        # Look for tags block
        tags_pattern = r'tags\s*=\s*\{([^}]+)\}'
        tags_match = re.search(tags_pattern, resource_body, re.DOTALL)

        if tags_match:
            tags_body = tags_match.group(1)
            # Parse key-value pairs
            tag_pattern = r'["\']?(\w+)["\']?\s*=\s*["\']([^"\']+)["\']'
            for tag_match in re.finditer(tag_pattern, tags_body):
                key = tag_match.group(1)
                value = tag_match.group(2)
                tags[key] = value

        return tags

    def _validate_tags(self, resource_type: str, resource_name: str,
                      tags: dict, file_path: str, prefix: str = '') -> bool:
        """Validate that resource has all mandatory tags"""
        missing_tags = []

        for tag_def in self.mandatory_tags:
            tag_key = tag_def['key']
            full_key = f"{prefix}{tag_key}" if prefix else tag_key

            if tag_key not in tags and full_key not in tags:
                missing_tags.append(tag_key)

        if missing_tags:
            self.issues.append({
                'resource': f"{resource_type}.{resource_name}",
                'file': file_path,
                'missing_tags': missing_tags,
                'message': f"Missing mandatory tags: {', '.join(missing_tags)}"
            })
            return False

        return True

    def get_results(self) -> dict:
        """Get check results"""
        return {
            'compliant': len(self.issues) == 0,
            'issues': self.issues,
            'resources_checked': self.resource_count,
            'required_tags': [
                {
                    'key': tag['key'],
                    'description': tag['description']
                }
                for tag in self.mandatory_tags
            ]
        }

    def save_results(self, output_path: str):
        """Save results to file"""
        results = self.get_results()
        with open(output_path, 'w') as f:
            json.dump(results, f, indent=2)


def main():
    parser = argparse.ArgumentParser(description='Check cost allocation tags compliance')
    parser.add_argument('--config', type=str, required=True,
                        help='Path to cost-allocation-tags.json config')
    parser.add_argument('--path', type=str, nargs='+', required=True,
                        help='Paths to check (Terraform/Kubernetes files)')
    parser.add_argument('--output', type=str, default='cost-tag-compliance.json',
                        help='Output file path')

    args = parser.parse_args()

    checker = CostTagChecker(args.config)

    # Check all paths
    compliant = True
    for path in args.path:
        if not checker.check_directory(path):
            compliant = False

    # Save results
    checker.save_results(args.output)

    # Print summary
    results = checker.get_results()
    if results['compliant']:
        print("✅ All resources have required cost allocation tags!")
        sys.exit(0)
    else:
        print(f"❌ Found {len(results['issues'])} tag compliance issues:")
        for issue in results['issues']:
            print(f"  - {issue['resource']}: {issue['message']}")
        sys.exit(1)


if __name__ == '__main__':
    main()
