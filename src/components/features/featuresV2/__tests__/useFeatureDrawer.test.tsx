import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'
import { ReactNode } from 'react'

import { CREATE_MORE_SWITCH_TEST_ID } from '~/components/drawers/createMore/CreateMoreControl'
import { addToast } from '~/core/apolloClient'
import {
  CreateFeatureDrawerDocument,
  FeatureForFeatureDrawerFragment,
  PrivilegeValueTypeEnum,
  UpdateFeatureDrawerDocument,
} from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  FEATURE_DRAWER_CODE_TEST_ID,
  FEATURE_DRAWER_REMOVE_DESCRIPTION_TEST_ID,
  FEATURE_DRAWER_SHOW_DESCRIPTION_TEST_ID,
} from '../constants'
import { useFeatureDrawer } from '../useFeatureDrawer'

type CapturedDrawerArgs = {
  title?: ReactNode
  children?: ReactNode
  mainAction?: ReactNode
  secondaryAction?: ReactNode
  form?: { id: string; submit: () => void | Promise<void> }
  closeOnSubmitSuccess?: boolean
  shouldPromptOnClose?: () => boolean
}

let lastDrawerArgs: CapturedDrawerArgs | null = null
const mockOpen = jest.fn((args: CapturedDrawerArgs) => {
  lastDrawerArgs = args
})
const mockClose = jest.fn()
const mockNavigate = jest.fn()

// drawerStack.ts uses import.meta and crashes Jest; mocking here also captures
// the args the hook passes to `open`.
jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
}))

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ organizationSlug: 'acme' }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, vars?: Record<string, unknown>) =>
      vars ? [key, ...Object.values(vars)].join('|') : key,
  }),
}))

const featureFixture: FeatureForFeatureDrawerFragment = {
  id: 'feat-1',
  name: 'Invite members',
  code: 'invite_members',
  description: 'Lets a customer invite teammates',
  privileges: [
    {
      id: 'priv-1',
      code: 'max_invites',
      name: 'Max invites',
      valueType: PrivilegeValueTypeEnum.Integer,
      config: { selectOptions: null },
    },
  ],
}

const renderDrawerHook = (mocks: MockedResponse[] = []) =>
  renderHook(() => useFeatureDrawer(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MockedProvider
        mocks={mocks}
        addTypename={false}
        defaultOptions={{ mutate: { errorPolicy: 'all' } }}
      >
        {children}
      </MockedProvider>
    ),
  })

const renderDrawerBody = () => {
  if (!lastDrawerArgs?.children) {
    throw new Error('Drawer was not opened')
  }
  return render(
    <MockedProvider mocks={[]} addTypename={false}>
      {lastDrawerArgs.children}
    </MockedProvider>,
  )
}

const codeInput = () =>
  screen.getByTestId(FEATURE_DRAWER_CODE_TEST_ID).querySelector('input') as HTMLInputElement

const createFeatureMock = (overrides: Partial<MockedResponse['result']> = {}): MockedResponse => ({
  request: { query: CreateFeatureDrawerDocument },
  variableMatcher: (vars) =>
    vars?.input?.name === 'Audit logs' &&
    vars?.input?.code === 'audit_logs' &&
    Array.isArray(vars?.input?.privileges) &&
    vars.input.privileges.length === 0,
  result: {
    data: {
      createFeature: {
        id: 'feat-2',
        name: 'Audit logs',
        code: 'audit_logs',
        description: null,
        privileges: [],
      },
    },
    ...overrides,
  },
})

const duplicateCodeError = new GraphQLError('Value already exists', {
  extensions: { code: 'value_already_exist', details: { code: ['value_already_exist'] } },
})

describe('useFeatureDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    lastDrawerArgs = null
  })

  describe('GIVEN create mode (no feature argument)', () => {
    it('opens with the create title, form id, create-more control and create label', () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer())

      expect(mockOpen).toHaveBeenCalledTimes(1)
      expect(lastDrawerArgs?.title).toBe('text_1752693359315fi592i0bpyz')
      expect(lastDrawerArgs?.form?.id).toBe('feature-drawer-form')
      expect(lastDrawerArgs?.closeOnSubmitSuccess).toBe(false)
      expect(lastDrawerArgs?.secondaryAction).toBeDefined()

      render(<>{lastDrawerArgs?.mainAction}</>)

      expect(screen.getByRole('button', { name: 'text_1752693359315fi592i0bpyz' })).toHaveAttribute(
        'type',
        'submit',
      )
    })

    it('creates a feature with an empty privileges array, closes, navigates and toasts', async () => {
      const { result } = renderDrawerHook([createFeatureMock()])

      act(() => result.current.openDrawer())
      renderDrawerBody()

      await userEvent.type(codeInput(), 'audit_logs')
      const nameInput = screen
        .getAllByRole('textbox')
        .find((el) => (el as HTMLInputElement).value === '') as HTMLInputElement

      await userEvent.type(nameInput, 'Audit logs')

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
      expect(mockNavigate).toHaveBeenCalledWith('/feature/feat-2/overview')
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        translateKey: 'text_1752692673069avy1qgb1ut9',
      })
    })

    it('keeps the drawer open and links the item in the toast when create more is on', async () => {
      const { result } = renderDrawerHook([createFeatureMock()])

      act(() => result.current.openDrawer())

      render(<>{lastDrawerArgs?.secondaryAction}</>)
      await userEvent.click(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID))

      renderDrawerBody()
      await userEvent.type(codeInput(), 'audit_logs')
      const nameInput = screen
        .getAllByRole('textbox')
        .find((el) => (el as HTMLInputElement).value === '') as HTMLInputElement

      await userEvent.type(nameInput, 'Audit logs')

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() =>
        expect(addToast).toHaveBeenCalledWith({
          severity: 'success',
          message: 'text_17964092268402v6fcv5tt7r|Audit logs|/acme/feature/feat-2/overview',
        }),
      )
      expect(mockClose).not.toHaveBeenCalled()
      expect(mockNavigate).not.toHaveBeenCalled()
    })

    it('keeps the drawer open on a duplicate code without toasting', async () => {
      const { result } = renderDrawerHook([
        createFeatureMock({ data: null, errors: [duplicateCodeError] }),
      ])

      act(() => result.current.openDrawer())
      renderDrawerBody()

      await userEvent.type(codeInput(), 'audit_logs')
      const nameInput = screen
        .getAllByRole('textbox')
        .find((el) => (el as HTMLInputElement).value === '') as HTMLInputElement

      await userEvent.type(nameInput, 'Audit logs')

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() => expect(result.current).toBeDefined())
      expect(mockClose).not.toHaveBeenCalled()
      expect(mockNavigate).not.toHaveBeenCalled()
      expect(addToast).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN edit mode (a feature argument)', () => {
    it('opens with the edit title, no create-more control and the save label', () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer({ feature: featureFixture }))

      expect(lastDrawerArgs?.title).toBe('text_1796409226840xs8zn0l7ce3')
      expect(lastDrawerArgs?.secondaryAction).toBeUndefined()

      render(<>{lastDrawerArgs?.mainAction}</>)

      expect(screen.getByRole('button', { name: 'text_17295436903260tlyb1gp1i7' })).toHaveAttribute(
        'type',
        'submit',
      )
    })

    it('prefills the form with the feature values and disables the code input', async () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer({ feature: featureFixture }))
      renderDrawerBody()

      await waitFor(() => expect(screen.getByDisplayValue('Invite members')).toBeInTheDocument())
      expect(screen.getByDisplayValue('invite_members')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Lets a customer invite teammates')).toBeInTheDocument()
      expect(codeInput()).toBeDisabled()
    })

    it('updates the feature, resending its existing privileges unchanged, closes and toasts', async () => {
      const updateVars = jest.fn()
      const { result } = renderDrawerHook([
        {
          request: { query: UpdateFeatureDrawerDocument },
          variableMatcher: (vars) => {
            updateVars(vars)
            return vars?.input?.id === 'feat-1'
          },
          result: {
            data: {
              updateFeature: { ...featureFixture, name: 'Invite teammates' },
            },
          },
        },
      ])

      act(() => result.current.openDrawer({ feature: featureFixture }))
      renderDrawerBody()

      const nameInput = await screen.findByDisplayValue('Invite members')

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Invite teammates')

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))

      const [{ input }] = updateVars.mock.calls[updateVars.mock.calls.length - 1]

      expect(input).toMatchObject({ id: 'feat-1', name: 'Invite teammates' })
      expect(input).not.toHaveProperty('code')
      expect(input.privileges).toEqual([
        { name: 'Max invites', code: 'max_invites', valueType: 'integer', config: undefined },
      ])
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        translateKey: 'text_1752692673069jy6jh9qsq5q',
      })
      expect(mockNavigate).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the optional description field', () => {
    it('reveals and removes a prefilled description in edit mode', async () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer({ feature: featureFixture }))
      renderDrawerBody()

      const removeButton = await screen.findByTestId(FEATURE_DRAWER_REMOVE_DESCRIPTION_TEST_ID)

      expect(screen.getByDisplayValue('Lets a customer invite teammates')).toBeInTheDocument()

      await userEvent.click(removeButton)

      expect(screen.queryByDisplayValue('Lets a customer invite teammates')).not.toBeInTheDocument()
      expect(screen.getByTestId(FEATURE_DRAWER_SHOW_DESCRIPTION_TEST_ID)).toBeInTheDocument()

      await userEvent.click(screen.getByTestId(FEATURE_DRAWER_SHOW_DESCRIPTION_TEST_ID))

      expect(screen.getByTestId(FEATURE_DRAWER_REMOVE_DESCRIPTION_TEST_ID)).toBeInTheDocument()
    })
  })
})
