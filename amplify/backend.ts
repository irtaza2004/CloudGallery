import { defineBackend } from '@aws-amplify/backend';
import { Stack } from 'aws-cdk-lib';
import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { postConfirmation } from './auth/post-confirmation/resource';
import { galleryApiFunction } from './functions/gallery-api/resource';

const backend = defineBackend({
  auth,
  data,
  storage,
  postConfirmation,
  galleryApiFunction,
});

const apiStack = backend.createStack('GalleryRestApiStack');
const userPool = backend.auth.resources.userPool;
const userPoolClient = backend.auth.resources.userPoolClient;
const region = Stack.of(apiStack).region;
const issuer = `https://cognito-idp.${region}.amazonaws.com/${userPool.userPoolId}`;

const authorizer = new HttpJwtAuthorizer('CognitoJwtAuthorizer', issuer, {
  jwtAudience: [userPoolClient.userPoolClientId],
});

const httpApi = new HttpApi(apiStack, 'CloudGalleryHttpApi', {
  apiName: 'CloudGalleryRestApi',
  corsPreflight: {
    allowOrigins: ['*'],
    allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.OPTIONS],
    allowHeaders: ['Authorization', 'Content-Type'],
  },
});

const lambdaIntegration = new HttpLambdaIntegration(
  'GalleryLambdaIntegration',
  backend.galleryApiFunction.resources.lambda
);

httpApi.addRoutes({
  path: '/photos-info',
  methods: [HttpMethod.GET],
  integration: lambdaIntegration,
  authorizer,
});

backend.addOutput({
  custom: {
    restApiUrl: httpApi.apiEndpoint,
  },
});
