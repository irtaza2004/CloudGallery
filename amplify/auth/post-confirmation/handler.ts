import type { PostConfirmationTriggerHandler } from 'aws-lambda';
import {
  AdminAddUserToGroupCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';

const client = new CognitoIdentityProviderClient();

export const handler: PostConfirmationTriggerHandler = async (event) => {
  const defaultGroupName = process.env.DEFAULT_GROUP_NAME ?? 'Users';

  await client.send(
    new AdminAddUserToGroupCommand({
      GroupName: defaultGroupName,
      Username: event.userName,
      UserPoolId: event.userPoolId,
    })
  );

  return event;
};
