# AWS course: curriculum coverage

Maps every bullet in `task.md` lines 1081–1151 (Cloud Fundamentals, AWS Services, Architecture)
to the module and lesson that teaches it. DevOps topics (task.md 1152–1182) belong to the DevOps
course and are not duplicated here.

Format: `module-slug` → `lesson-slug` (subtopic, where useful).

## Cloud Fundamentals

| Bullet | Module | Lesson |
|---|---|---|
| What is cloud computing? | 01 `cloud-fundamentals` | `cloud-computing-models` |
| IaaS, PaaS, SaaS | 01 `cloud-fundamentals` | `cloud-computing-models` (IaaS, PaaS and SaaS) |
| Public, private, hybrid cloud | 01 `cloud-fundamentals` | `cloud-computing-models` (Public, private and hybrid cloud) |
| Regions and availability zones | 01 `cloud-fundamentals` | `global-infrastructure-and-availability` |
| Shared responsibility model | 01 `cloud-fundamentals` | `cloud-computing-models` (The shared responsibility model) |
| Scalability and elasticity | 01 `cloud-fundamentals` | `global-infrastructure-and-availability` (Scalability vs elasticity) |
| High availability | 01 `cloud-fundamentals` | `global-infrastructure-and-availability` (High availability and fault tolerance); applied in 10 `multi-az-high-availability-and-disaster-recovery` |

## AWS Services: Compute

| Bullet | Module | Lesson |
|---|---|---|
| EC2 | 02 `compute-ec2` | `ec2-fundamentals` |
| Lambda | 03 `serverless-and-containers` | `aws-lambda` |
| ECS | 03 `serverless-and-containers` | `containers-ecs-eks-beanstalk` |
| EKS | 03 `serverless-and-containers` | `containers-ecs-eks-beanstalk` |
| Elastic Beanstalk | 03 `serverless-and-containers` | `containers-ecs-eks-beanstalk` |
| Auto Scaling | 02 `compute-ec2` | `auto-scaling` |

## AWS Services: Storage

| Bullet | Module | Lesson |
|---|---|---|
| S3 | 04 `storage` | `amazon-s3` |
| EBS | 04 `storage` | `ebs-and-efs` |
| EFS | 04 `storage` | `ebs-and-efs` |
| Storage classes | 04 `storage` | `s3-storage-classes-and-lifecycle` |
| Lifecycle policies | 04 `storage` | `s3-storage-classes-and-lifecycle` |

## AWS Services: Networking

| Bullet | Module | Lesson |
|---|---|---|
| VPC | 05 `networking` | `vpc-subnets-and-routing` |
| Subnets | 05 `networking` | `vpc-subnets-and-routing` |
| Route tables | 05 `networking` | `vpc-subnets-and-routing` |
| Internet Gateway | 05 `networking` | `vpc-subnets-and-routing` |
| NAT Gateway | 05 `networking` | `vpc-subnets-and-routing` (cost angle in 10 `cost-optimization-and-well-architected`) |
| Security Groups | 05 `networking` | `security-groups-and-nacls` |
| Network ACL | 05 `networking` | `security-groups-and-nacls` |
| Route 53 | 05 `networking` | `route53-and-cloudfront` |
| CloudFront | 05 `networking` | `route53-and-cloudfront` |
| Load Balancers | 05 `networking` | `elastic-load-balancing` |

## AWS Services: Databases

| Bullet | Module | Lesson |
|---|---|---|
| RDS | 06 `databases` | `rds-and-aurora` |
| Aurora | 06 `databases` | `rds-and-aurora` |
| DynamoDB | 06 `databases` | `dynamodb` |
| ElastiCache | 06 `databases` | `elasticache` |

## AWS Services: Security

| Bullet | Module | Lesson |
|---|---|---|
| IAM | 07 `security-and-identity` | `iam-identities-and-roles`, `iam-policies-and-evaluation` |
| Roles | 07 `security-and-identity` | `iam-identities-and-roles` |
| Policies | 07 `security-and-identity` | `iam-policies-and-evaluation` (incl. SCPs, permissions boundaries, ABAC) |
| KMS | 07 `security-and-identity` | `kms-secrets-manager-and-parameter-store` |
| Secrets Manager | 07 `security-and-identity` | `kms-secrets-manager-and-parameter-store` |
| Parameter Store | 07 `security-and-identity` | `kms-secrets-manager-and-parameter-store` |
| Cognito | 07 `security-and-identity` | `amazon-cognito` |

## AWS Services: Monitoring

| Bullet | Module | Lesson |
|---|---|---|
| CloudWatch | 08 `monitoring-and-observability` | `amazon-cloudwatch` |
| CloudTrail | 08 `monitoring-and-observability` | `cloudtrail-and-x-ray` |
| AWS X-Ray | 08 `monitoring-and-observability` | `cloudtrail-and-x-ray` |

## AWS Services: Messaging

| Bullet | Module | Lesson |
|---|---|---|
| SQS | 09 `messaging-and-events` | `amazon-sqs` |
| SNS | 09 `messaging-and-events` | `amazon-sns` |
| EventBridge | 09 `messaging-and-events` | `amazon-eventbridge` |

## Architecture

| Bullet | Module | Lesson |
|---|---|---|
| Serverless | 10 `architecture` | `serverless-and-event-driven-architecture` |
| Event-driven systems | 10 `architecture` | `serverless-and-event-driven-architecture` (building blocks in 09 `messaging-and-events`) |
| Multi-AZ | 10 `architecture` | `multi-az-high-availability-and-disaster-recovery` |
| High availability | 10 `architecture` | `multi-az-high-availability-and-disaster-recovery` |
| Disaster recovery | 10 `architecture` | `multi-az-high-availability-and-disaster-recovery` |
| Cost optimization | 10 `architecture` | `cost-optimization-and-well-architected` |

## Totals

10 modules, 28 lessons. Validated with `npx tsx scripts/validate-content.ts aws` (0 errors, 0 warnings).
