import { generatePath } from 'react-router'

import { TableColumn } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { COPY_TO_PRODUCTION_ACTION_TEST_ID } from '~/components/sandbox/useCopyToProduction'
import { CopyToProductionItemTypeEnum, FeatureFlagEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import FeaturesList from '../FeaturesList'

const FEATURE_ROW_ICON_TEST_ID = 'switch/medium'

const mockMainHeaderConfigure = jest.fn()
const mockTableProps = jest.fn()
const mockHasPermissions = jest.fn()
const mockHasFeatureFlag = jest.fn()
const mockOpenFeatureDrawer = jest.fn()
const mockIsFeatureFlagActive = jest.fn()

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({ hasFeatureFlag: mockHasFeatureFlag }),
}))

jest.mock('~/core/utils/featureFlags', () => ({
  ...jest.requireActual('~/core/utils/featureFlags'),
  isFeatureFlagActive: (flag: string) => mockIsFeatureFlagActive(flag),
}))

jest.mock('~/components/features/featuresV2/useFeatureDrawer', () => ({
  useFeatureDrawer: () => ({ openDrawer: mockOpenFeatureDrawer }),
}))

jest.mock('~/components/MainHeader/MainHeader', () => ({
  MainHeader: {
    Configure: (props: Record<string, unknown>) => {
      mockMainHeaderConfigure(props)
      return null
    },
  },
}))

jest.mock('~/components/designSystem/Table/Table', () => ({
  Table: (props: Record<string, unknown>) => {
    mockTableProps(props)
    return null
  },
}))

jest.mock('~/components/designSystem/Pagination', () => ({
  PaginatedContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  usePageSearchParam: () => ({ page: 1, goToPage: jest.fn() }),
}))

jest.mock('~/components/SearchInput', () => ({
  SearchInput: () => null,
}))

jest.mock('~/components/features/DeleteFeatureDialog', () => ({
  useDeleteFeatureDialog: () => ({ openDeleteFeatureDialog: jest.fn() }),
}))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: jest.fn(() => jest.fn()),
  generatePath: jest.fn((route: string) => route),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/hooks/useDebouncedSearch', () => ({
  useDebouncedSearch: () => ({
    debouncedSearch: jest.fn(),
    isLoading: false,
  }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetFeaturesListLazyQuery: () => [
    jest.fn(),
    {
      data: null,
      error: null,
      loading: false,
      fetchMore: jest.fn(),
      variables: {},
    },
  ],
}))

const mockCopyToProduction = jest.fn()
let mockCanCopyToProduction = false

jest.mock('~/components/sandbox/useCopyToProduction', () => ({
  ...jest.requireActual('~/components/sandbox/useCopyToProduction'),
  useCopyToProduction: () => ({
    canCopyToProduction: mockCanCopyToProduction,
    copyToProduction: mockCopyToProduction,
  }),
}))

describe('FeaturesList', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasFeatureFlag.mockReturnValue(false)
    mockIsFeatureFlagActive.mockReturnValue(false)
  })

  describe('GIVEN the component is rendered', () => {
    describe('WHEN user has featuresCreate permission', () => {
      it('THEN should pass a create action to MainHeader.Configure', () => {
        mockHasPermissions.mockImplementation((perms: string[]) => perms.includes('featuresCreate'))

        render(<FeaturesList />)

        expect(mockMainHeaderConfigure).toHaveBeenCalledWith(
          expect.objectContaining({
            actions: expect.objectContaining({
              items: expect.arrayContaining([
                expect.objectContaining({
                  type: 'action',
                  variant: 'primary',
                }),
              ]),
            }),
          }),
        )
      })
    })

    describe('WHEN user has no create permission', () => {
      it('THEN should pass empty actions to MainHeader.Configure', () => {
        mockHasPermissions.mockReturnValue(false)

        render(<FeaturesList />)

        expect(mockMainHeaderConfigure).toHaveBeenCalledWith(
          expect.objectContaining({
            actions: expect.objectContaining({
              items: expect.arrayContaining([
                expect.objectContaining({
                  hidden: true,
                }),
              ]),
            }),
          }),
        )
      })
    })

    it('THEN should configure entity with view name', () => {
      mockHasPermissions.mockReturnValue(false)

      render(<FeaturesList />)

      expect(mockMainHeaderConfigure).toHaveBeenCalledWith(
        expect.objectContaining({
          entity: expect.objectContaining({
            viewName: expect.any(String),
          }),
        }),
      )
    })

    it('THEN should pass filtersSection to MainHeader.Configure', () => {
      mockHasPermissions.mockReturnValue(false)

      render(<FeaturesList />)

      expect(mockMainHeaderConfigure).toHaveBeenCalledWith(
        expect.objectContaining({
          filtersSection: expect.anything(),
        }),
      )
    })
  })

  describe('GIVEN user has all row-level permissions', () => {
    describe('WHEN actionColumn is called for a feature', () => {
      it('THEN should return edit and delete actions', () => {
        mockHasPermissions.mockReturnValue(true)

        render(<FeaturesList />)

        const actionColumn = mockTableProps.mock.calls[0]?.[0]?.actionColumn as (
          item: Record<string, unknown>,
        ) => { startIcon: string }[]

        const actions = actionColumn({ id: 'feat-1', name: 'Test Feature', code: 'test' })

        expect(actions).toHaveLength(2)
        expect(actions[0]).toEqual(expect.objectContaining({ startIcon: 'pen' }))
        expect(actions[1]).toEqual(expect.objectContaining({ startIcon: 'trash' }))
      })
    })
  })

  describe('GIVEN user has no row-level permissions', () => {
    describe('WHEN actionColumn is called for a feature', () => {
      it('THEN should return empty array', () => {
        mockHasPermissions.mockReturnValue(false)

        render(<FeaturesList />)

        const actionColumn = mockTableProps.mock.calls[0]?.[0]?.actionColumn as (
          item: Record<string, unknown>,
        ) => unknown[]

        const actions = actionColumn({ id: 'feat-1', name: 'Test Feature', code: 'test' })

        expect(actions).toEqual([])
      })
    })
  })

  describe('GIVEN user has only featuresUpdate permission', () => {
    describe('WHEN actionColumn is called', () => {
      it('THEN should return only the edit action', () => {
        mockHasPermissions.mockImplementation((perms: string[]) => perms.includes('featuresUpdate'))

        render(<FeaturesList />)

        const actionColumn = mockTableProps.mock.calls[0]?.[0]?.actionColumn as (
          item: Record<string, unknown>,
        ) => { startIcon: string }[]

        const actions = actionColumn({ id: 'feat-1', name: 'Test Feature', code: 'test' })

        expect(actions).toHaveLength(1)
        expect(actions[0]).toEqual(expect.objectContaining({ startIcon: 'pen' }))
      })
    })
  })

  describe('GIVEN user has only featuresDelete permission', () => {
    describe('WHEN actionColumn is called', () => {
      it('THEN should return only the delete action', () => {
        mockHasPermissions.mockImplementation((perms: string[]) => perms.includes('featuresDelete'))

        render(<FeaturesList />)

        const actionColumn = mockTableProps.mock.calls[0]?.[0]?.actionColumn as (
          item: Record<string, unknown>,
        ) => { startIcon: string }[]

        const actions = actionColumn({ id: 'feat-1', name: 'Test Feature', code: 'test' })

        expect(actions).toHaveLength(1)
        expect(actions[0]).toEqual(expect.objectContaining({ startIcon: 'trash' }))
      })
    })
  })

  describe('GIVEN the edit action is a link', () => {
    describe('WHEN its target is built', () => {
      it('THEN should point at the feature edit route', () => {
        mockHasPermissions.mockReturnValue(true)

        render(<FeaturesList />)

        const actionColumn = mockTableProps.mock.calls[0]?.[0]?.actionColumn as (
          item: Record<string, unknown>,
        ) => ActionItem<{ id: string }>[]

        const [editAction] = actionColumn({ id: 'feat-1', name: 'Test Feature', code: 'test' })

        editAction?.link?.({ id: 'feat-1' })

        expect(generatePath).toHaveBeenLastCalledWith('/update/feature/:featureId', {
          featureId: 'feat-1',
        })
      })
    })
  })

  describe('GIVEN copy to production', () => {
    const COPY_ROW = { id: 'feat-1', name: 'Test Feature', code: 'test' }

    const getCopyAction = () => {
      const actionColumn = mockTableProps.mock.calls[0]?.[0]?.actionColumn as (
        item: typeof COPY_ROW,
      ) => ActionItem<typeof COPY_ROW>[]

      return actionColumn(COPY_ROW).find(
        (action) => action.dataTest === COPY_TO_PRODUCTION_ACTION_TEST_ID,
      )
    }

    afterEach(() => {
      mockCanCopyToProduction = false
    })

    it('WHEN the member can copy items THEN the row action copies the item to production', () => {
      mockCanCopyToProduction = true

      render(<FeaturesList />)

      const moveAction = getCopyAction()

      expect(moveAction?.startIcon).toBe('outside')

      moveAction?.onAction?.(COPY_ROW)

      expect(mockCopyToProduction).toHaveBeenCalledWith({
        itemType: CopyToProductionItemTypeEnum.Feature,
        id: COPY_ROW.id,
        code: COPY_ROW.code,
      })
    })

    it('WHEN the member cannot copy items THEN there is no copy to production row action', () => {
      render(<FeaturesList />)

      expect(getCopyAction()).toBeUndefined()
    })
  })

  describe('GIVEN Product Catalog and the Entitlements V2 harness are both enabled', () => {
    beforeEach(() => {
      mockHasFeatureFlag.mockImplementation(
        (flag: string) => flag === FeatureFlagEnum.ProductCatalog,
      )
      mockIsFeatureFlagActive.mockReturnValue(true)
    })

    it('THEN the header create action opens the drawer instead of navigating', () => {
      mockHasPermissions.mockReturnValue(true)

      render(<FeaturesList />)

      const [createAction] = mockMainHeaderConfigure.mock.calls[0]?.[0]?.actions?.items as {
        onClick: () => void
      }[]

      createAction.onClick()

      expect(mockOpenFeatureDrawer).toHaveBeenCalledWith()
    })

    it('THEN the row edit action opens the drawer instead of linking to the update route', () => {
      mockHasPermissions.mockReturnValue(true)

      render(<FeaturesList />)

      const actionColumn = mockTableProps.mock.calls[0]?.[0]?.actionColumn as (
        item: Record<string, unknown>,
      ) => ActionItem<Record<string, unknown>>[]

      const feature = { id: 'feat-1', name: 'Test Feature', code: 'test' }
      const [editAction] = actionColumn(feature)

      expect(editAction?.link).toBeUndefined()

      editAction?.onAction?.(feature)

      expect(mockOpenFeatureDrawer).toHaveBeenCalledWith({ feature })
    })

    it('THEN the count column reports privileges instead of subscriptions', () => {
      mockHasPermissions.mockReturnValue(true)

      render(<FeaturesList />)

      const columns = mockTableProps.mock.calls[0]?.[0]?.columns as TableColumn<
        Record<string, unknown>
      >[]

      expect(columns.some((column) => column.key === 'privilegesCount')).toBe(true)
      expect(columns.some((column) => column.key === 'subscriptionsCount')).toBe(false)
    })

    it('THEN the list is inset in the page gutter and its rows have no feature icon', () => {
      render(<FeaturesList />)

      const tableProps = mockTableProps.mock.calls[0]?.[0]
      const nameColumn = (tableProps?.columns as TableColumn<Record<string, unknown>>[]).find(
        (column) => column.key === 'name',
      )
      const { queryByTestId } = render(
        <>{nameColumn?.content({ id: 'feat-1', name: 'Invite', code: 'invite' })}</>,
      )

      expect(tableProps?.containerSize).toBe(4)
      expect(queryByTestId(FEATURE_ROW_ICON_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the Entitlements V2 harness is off', () => {
    it('THEN the list keeps its full-width layout and its rows keep the feature icon', () => {
      render(<FeaturesList />)

      const tableProps = mockTableProps.mock.calls[0]?.[0]
      const nameColumn = (tableProps?.columns as TableColumn<Record<string, unknown>>[]).find(
        (column) => column.key === 'name',
      )
      const { getByTestId } = render(
        <>{nameColumn?.content({ id: 'feat-1', name: 'Invite', code: 'invite' })}</>,
      )

      expect(tableProps?.containerSize).toEqual({ default: 16, md: 48 })
      expect(getByTestId(FEATURE_ROW_ICON_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN Product Catalog is enabled but the Entitlements V2 harness is not', () => {
    beforeEach(() => {
      mockHasFeatureFlag.mockImplementation(
        (flag: string) => flag === FeatureFlagEnum.ProductCatalog,
      )
      mockIsFeatureFlagActive.mockReturnValue(false)
    })

    it('THEN the header create action still navigates instead of opening the drawer', () => {
      mockHasPermissions.mockReturnValue(true)

      render(<FeaturesList />)

      const [createAction] = mockMainHeaderConfigure.mock.calls[0]?.[0]?.actions?.items as {
        onClick: () => void
      }[]

      createAction.onClick()

      expect(mockOpenFeatureDrawer).not.toHaveBeenCalled()
    })

    it('THEN the count column still reports subscriptions', () => {
      mockHasPermissions.mockReturnValue(true)

      render(<FeaturesList />)

      const columns = mockTableProps.mock.calls[0]?.[0]?.columns as TableColumn<
        Record<string, unknown>
      >[]

      expect(columns.some((column) => column.key === 'subscriptionsCount')).toBe(true)
      expect(columns.some((column) => column.key === 'privilegesCount')).toBe(false)
    })
  })
})
