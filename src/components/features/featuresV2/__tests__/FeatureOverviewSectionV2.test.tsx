import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { GetFeatureForOverviewV2Document, PrivilegeValueTypeEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import {
  FEATURE_OVERVIEW_V2_EDIT_TEST_ID,
  FeatureOverviewSectionV2,
} from '../FeatureOverviewSectionV2'

const mockOpenEditFeatureDrawer = jest.fn()
const mockHasPermissions = jest.fn()

jest.mock('../useFeatureDrawer', () => ({
  useFeatureDrawer: () => ({ openDrawer: mockOpenEditFeatureDrawer }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ featureId: 'feat-1' }),
}))

type FeatureOverrides = {
  description?: string | null
}

const buildMock = ({ description = 'Lets a customer invite teammates' }: FeatureOverrides) => ({
  request: {
    query: GetFeatureForOverviewV2Document,
    variables: { id: 'feat-1' },
  },
  result: {
    data: {
      feature: {
        __typename: 'FeatureObject',
        id: 'feat-1',
        name: 'Invite members',
        code: 'invite_members',
        description,
        privileges: [
          {
            __typename: 'PrivilegeObject',
            id: 'priv-1',
            code: 'max_invites',
            name: 'Max invites',
            valueType: PrivilegeValueTypeEnum.Integer,
            config: { __typename: 'PrivilegeConfigObject', selectOptions: null },
          },
        ],
      },
    },
  },
})

const renderSection = (overrides: FeatureOverrides = {}): void => {
  render(<FeatureOverviewSectionV2 />, {
    wrapper: ({ children }) => (
      <AllTheProviders forceTypenames mocks={[buildMock(overrides)]}>
        {children}
      </AllTheProviders>
    ),
  })
}

describe('FeatureOverviewSectionV2', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
  })

  it('GIVEN a feature THEN renders its name, code and description', async () => {
    renderSection()

    await waitFor(() => expect(screen.getByText('Invite members')).toBeInTheDocument())
    expect(screen.getByText('invite_members')).toBeInTheDocument()
    expect(screen.getByText('Lets a customer invite teammates')).toBeInTheDocument()
  })

  it('GIVEN no description THEN hides the description row', async () => {
    renderSection({ description: null })

    await waitFor(() => expect(screen.getByText('Invite members')).toBeInTheDocument())
    expect(screen.queryByText('text_6388b923e514213fed58331c')).not.toBeInTheDocument()
  })

  it('GIVEN update permission THEN offers Edit', async () => {
    renderSection()

    await waitFor(() =>
      expect(screen.getByTestId(FEATURE_OVERVIEW_V2_EDIT_TEST_ID)).toBeInTheDocument(),
    )
  })

  it('GIVEN no update permission THEN keeps the section title and hides Edit', async () => {
    mockHasPermissions.mockReturnValue(false)
    renderSection()

    await waitFor(() => expect(screen.getByText('Invite members')).toBeInTheDocument())
    expect(screen.getByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.getByText('text_1796409226840it07h9ph19h')).toBeInTheDocument()
    expect(screen.queryByTestId(FEATURE_OVERVIEW_V2_EDIT_TEST_ID)).not.toBeInTheDocument()
  })

  it('GIVEN a click on Edit THEN opens the drawer seeded with the feature', async () => {
    renderSection()

    await waitFor(() =>
      expect(screen.getByTestId(FEATURE_OVERVIEW_V2_EDIT_TEST_ID)).toBeInTheDocument(),
    )
    await userEvent.click(screen.getByTestId(FEATURE_OVERVIEW_V2_EDIT_TEST_ID))

    expect(mockOpenEditFeatureDrawer).toHaveBeenCalledWith({
      feature: expect.objectContaining({ id: 'feat-1', code: 'invite_members' }),
    })
  })
})
