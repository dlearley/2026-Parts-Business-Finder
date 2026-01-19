# Incident Scenario 1: API Service Failure

## Scenario Description

**Incident**: API service is returning 500 errors for all requests  
**Severity**: P0  
**Detection**: Monitoring alert "High Error Rate"  
**Time**: 2:30 AM

## Initial Information

- Error rate jumped from 0.1% to 95% in 2 minutes
- All API endpoints affected
- Users cannot log in or access any functionality
- Recent deployment: v2.1.0 deployed 10 minutes ago

## Your Mission

You are the on-call engineer. Respond to this incident following proper procedures.

## Steps to Practice

1. **Detect & Acknowledge** (< 5 min)
   - Acknowledge PagerDuty alert
   - Review monitoring dashboards
   - Note detection time

2. **Initial Assessment** (2-5 min)
   - Check error logs
   - Identify affected systems
   - Assess customer impact
   - Determine severity (P0)

3. **Declare Incident** (2-3 min)
   - Post in #incidents channel
   - Update status page
   - Activate war room

4. **Diagnosis** (5-10 min)
   - Review recent deployment (v2.1.0)
   - Check logs for error patterns
   - Identify root cause

5. **Mitigation** (5 min)
   - Decision: Rollback to v2.0.0
   - Execute rollback
   - Monitor error rate

6. **Verification** (5 min)
   - Verify error rate < 0.1%
   - Verify users can access system
   - Confirm resolution

7. **Resolution** (5 min)
   - Update status page to resolved
   - Notify team
   - Document timeline

## Root Cause (Reveal After Attempt)

A bug in v2.1.0 authentication middleware causing all API requests to fail.

## Expected MTTR

< 30 minutes from detection to resolution

## Instructor Evaluation

- Detection time: _______
- Initial assessment: _______
- Incident declaration: _______
- Diagnosis time: _______
- Mitigation time: _______
- Total MTTR: _______
- **Result**: ☐ Pass  ☐ Needs Improvement
