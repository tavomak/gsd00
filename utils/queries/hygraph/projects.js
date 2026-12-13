import { gql } from 'graphql-request';

export const GET_PROJECTS = gql`
  query getProjects($locales: [Locale!]!) {
    projects(locales: $locales, first: 100) {
      id
      slug
      title
      categories
      primaryImage(locales: en) {
        url
      }
      seoMetadata {
        seoImage(locales: en) {
          url
        }
      }
    }
  }
`;

export const GET_ORIGINAL_PROJECTS = gql`
  query getOriginalProjects($locales: [Locale!]!, $first: Int = 100) {
    projects(
      locales: $locales
      first: $first
      where: { categories_contains_some: [originals] }
      orderBy: createdAt_DESC
    ) {
      id
      slug
      title
      categories
      primaryImage(locales: en) {
        url
      }
      seoMetadata {
        seoImage(locales: en) {
          url
        }
      }
    }
  }
`;

export const GET_PROJECT_BY_SLUG = gql`
  query getProjectBySlug($slug: String!, $locales: [Locale!]!) {
    project(where: { slug: $slug }, locales: $locales) {
      id
      slug
      title
      categories
      seoMetadata {
        title
        seoDescription
        seoImage(locales: en) {
          url
        }
      }
      description {
        raw
      }
      primaryImage(locales: en) {
        url
      }
      gallery(locales: en) {
        id
        url
      }
      videoList
    }
  }
`;
